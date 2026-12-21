import type { ParcelSuggestion } from "@/app/lib/map/rank-location-suggestions";
import { PARCEL_QUERY_URL } from "@/app/lib/parcels/parcels";
import { createClient } from "@/app/lib/supabase/server";

const MAX_SUGGESTIONS = 15;
const PAGE_SIZE = 50;
const QUERY_TIMEOUT_MS = 8_000;
const PATTERN_CHUNK = 24;
const INTERLEAVED_MIN = 8;
const INSERTION_PREFIX = 7;

type ParcelRow = {
  objectId: number;
  localId: string;
  stateId: string;
};

/** Suggests Ohio parcels whose local or state ID matches the typed text. */
export async function suggestParcels(text: string): Promise<ParcelSuggestion[]> {
  const parsed = readParcelQuery(text);
  if (!parsed) {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const authId = data?.claims.sub;
  if (error || typeof authId !== "string") {
    return [];
  }

  const { typed, stripped } = parsed;
  const stateLike = isStateLikeQuery(stripped);
  const remainder = stateLike ? stripped.slice(5) : "";
  const prefixPatterns = unique([
    ...localPrefixPatterns(typed, stripped),
    ...(remainder.length >= 3 ? localPrefixPatterns(remainder, remainder) : []),
  ]);
  const punctuatedPatterns = unique([
    ...localPunctuatedPatterns(stripped),
    ...(remainder.length >= 3 ? localPunctuatedPatterns(remainder) : []),
  ]);
  const typedHasPunctuation = /[-.]/.test(typed);
  const exactWhere = exactIdWhere(typed, stripped, stateLike);
  const prefixWhere = likeWhere("LocalParcelID", prefixPatterns);
  const punctuatedWheres = chunkPatterns(punctuatedPatterns)
    .map((patterns) => likeWhere("LocalParcelID", patterns))
    .filter((where): where is string => where !== null);
  const stateWhere = stateLike
    ? likeWhere("StateParcelID", stateLikePrefixes(typed, stripped))
    : null;

  // Keep unpunctuated prefixes off the punctuated pages. A broad prefix can fill
  // the 50-row page and hide stored IDs that only match after hyphens or dots.
  const exactPromise = queryParcelRows(exactWhere);
  const prefixPromise = queryParcelRows(prefixWhere);
  const statePromise = stateWhere
    ? queryParcelRows(stateWhere)
    : Promise.resolve(null);
  const punctuatedPromise = typedHasPunctuation
    ? Promise.resolve([] as Array<ParcelRow[] | null>)
    : Promise.all(punctuatedWheres.map((where) => queryParcelRows(where)));

  const [exactRows, prefixRows, punctuatedPages, stateRows] = await Promise.all([
    exactPromise,
    prefixPromise,
    punctuatedPromise,
    statePromise,
  ]);

  let extraPages = punctuatedPages;
  const prefixMatches = rankedMatches(
    [...(exactRows ?? []), ...(prefixRows ?? []), ...(stateRows ?? [])],
    stripped,
    remainder,
    stateLike,
  );
  if (typedHasPunctuation && prefixMatches.length === 0) {
    extraPages = await Promise.all(
      punctuatedWheres.map((where) => queryParcelRows(where)),
    );
  }

  const extraRows = extraPages.flatMap((page) => page ?? []);
  const exactFailed = exactRows === null;
  const prefixFailed = prefixWhere !== null && prefixRows === null;
  const extraFailed =
    extraPages.length === 0 || extraPages.every((page) => page === null);
  if (
    exactFailed &&
    prefixFailed &&
    extraFailed &&
    (stateRows === null || stateRows.length === 0)
  ) {
    return [];
  }

  const matches =
    extraRows.length > 0
      ? rankedMatches(
          [
            ...(exactRows ?? []),
            ...(prefixRows ?? []),
            ...extraRows,
            ...(stateRows ?? []),
          ],
          stripped,
          remainder,
          stateLike,
        )
      : prefixMatches;

  return matches.slice(0, MAX_SUGGESTIONS).map(({ objectId, parcelId }) => ({
    objectId,
    parcelId,
  }));
}

function rankedMatches(
  rows: ParcelRow[],
  stripped: string,
  remainder: string,
  stateLike: boolean,
): Array<ParcelSuggestion & { rank: number; sortId: string }> {
  const seen = new Set<number>();
  const matches: Array<ParcelSuggestion & { rank: number; sortId: string }> = [];
  for (const row of rows) {
    if (seen.has(row.objectId)) {
      continue;
    }
    if (!rowMatches(stripped, remainder, stateLike, row)) {
      continue;
    }
    const parcelId = displayParcelId(stripped, stateLike, row);
    if (!parcelId) {
      continue;
    }
    seen.add(row.objectId);
    matches.push({
      objectId: row.objectId,
      parcelId,
      rank: exactRank(stripped, row),
      sortId: stripId(parcelId),
    });
  }

  matches.sort((left, right) => {
    if (left.rank !== right.rank) {
      return left.rank - right.rank;
    }
    return left.sortId.localeCompare(right.sortId);
  });
  return matches;
}

function readParcelQuery(
  text: string,
): { typed: string; stripped: string } | null {
  const trimmed = text.trim();
  if (trimmed.length < 3) {
    return null;
  }

  const typed = trimmed.replace(/[^A-Za-z0-9.\-\s]/g, "").replace(/\s+/g, " ").trim();
  const stripped = typed.replace(/[-.\s]/g, "");
  if (typed.length < 3 || stripped.length < 3 || !/^[A-Za-z0-9]+$/.test(stripped)) {
    return null;
  }
  return { typed, stripped };
}

function isStateLikeQuery(stripped: string): boolean {
  return /^39\d{3}/.test(stripped) && stripped.replace(/\D/g, "").length >= 5;
}

function localPrefixPatterns(typed: string, stripped: string): string[] {
  const patterns: string[] = [];
  addPrefix(patterns, typed.replace(/\s+/g, ""));
  addPrefix(patterns, stripped);
  return unique(patterns);
}

function localPunctuatedPatterns(stripped: string): string[] {
  const basis =
    stripped.length > INSERTION_PREFIX
      ? stripped.slice(0, INSERTION_PREFIX)
      : stripped;
  const patterns = [
    ...insertedPatterns(basis, "-"),
    ...insertedPatterns(basis, "."),
  ];
  if (stripped.length >= INTERLEAVED_MIN) {
    patterns.push(interleavedPattern(stripped));
  }
  return unique(patterns);
}

function stateLikePrefixes(typed: string, stripped: string): string[] {
  const compact = typed.replace(/\s+/g, "");
  const fips = stripped.slice(0, 5);
  const remainder = stripped.slice(5);
  const canonical = remainder.length > 0 ? `${fips}-${remainder}` : fips;
  return unique(
    [compact.slice(0, 12), canonical.slice(0, 12)]
      .filter((prefix) => prefix.length > 0)
      .map((prefix) => `${escapeLike(prefix)}%`),
  );
}

function addPrefix(patterns: string[], value: string) {
  if (value.length > 0) {
    patterns.push(`${escapeLike(value)}%`);
  }
}

function interleavedPattern(stripped: string): string {
  return `${stripped.split("").map(escapeLike).join("%")}%`;
}

function insertedPatterns(stripped: string, separator: "-" | "."): string[] {
  const patterns: string[] = [];
  const gaps = stripped.length - 1;
  const limit = 1 << gaps;
  for (let mask = 1; mask < limit; mask += 1) {
    let pattern = stripped[0] ?? "";
    for (let index = 0; index < gaps; index += 1) {
      if (mask & (1 << index)) {
        pattern += separator;
      }
      pattern += stripped[index + 1] ?? "";
    }
    patterns.push(`${escapeLike(pattern)}%`);
  }
  return patterns;
}

function chunkPatterns(patterns: string[]): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < patterns.length; index += PATTERN_CHUNK) {
    chunks.push(patterns.slice(index, index + PATTERN_CHUNK));
  }
  return chunks;
}

function likeWhere(field: "LocalParcelID" | "StateParcelID", patterns: string[]) {
  if (patterns.length === 0) {
    return null;
  }
  return patterns.map((pattern) => `${field} LIKE '${pattern}'`).join(" OR ");
}

function exactIdWhere(
  typed: string,
  stripped: string,
  stateLike: boolean,
): string {
  const ids = unique(
    [typed.replace(/\s+/g, ""), stripped].filter((id) => id.length > 0),
  );
  const clauses = ids.map((id) => `LocalParcelID = '${escapeLike(id)}'`);
  if (stateLike) {
    for (const id of ids) {
      clauses.push(`StateParcelID = '${escapeLike(id)}'`);
    }
    const remainder = stripped.slice(5);
    if (remainder.length > 0) {
      clauses.push(
        `StateParcelID = '${escapeLike(`${stripped.slice(0, 5)}-${remainder}`)}'`,
      );
    }
  }
  return clauses.join(" OR ");
}

function orderByFields(where: string): string {
  if (where.includes("StateParcelID") && !where.includes("LocalParcelID")) {
    return "StateParcelID";
  }
  return "LocalParcelID";
}

function escapeLike(value: string): string {
  return value.replace(/'/g, "''");
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function stripId(value: string): string {
  return value.replace(/[-.\s]/g, "").toUpperCase();
}

function rowMatches(
  stripped: string,
  remainder: string,
  stateLike: boolean,
  row: ParcelRow,
): boolean {
  const query = stripped.toUpperCase();
  const local = stripId(row.localId);
  const state = stripId(row.stateId);
  if (local.startsWith(query) || state.startsWith(query)) {
    return true;
  }
  return stateLike && remainder.length >= 3 && local.startsWith(remainder.toUpperCase());
}

function exactRank(stripped: string, row: ParcelRow): number {
  const query = stripped.toUpperCase();
  if (stripId(row.localId) === query || stripId(row.stateId) === query) {
    return 0;
  }
  return 1;
}

function displayParcelId(
  stripped: string,
  stateLike: boolean,
  row: ParcelRow,
): string {
  const local = row.localId.trim();
  const state = row.stateId.trim();
  if (stateLike && state && stripId(state).startsWith(stripped.toUpperCase())) {
    return state;
  }
  if (local) {
    return local;
  }
  return state;
}

async function queryParcelRows(where: string | null): Promise<ParcelRow[] | null> {
  if (!where) {
    return [];
  }

  const url = new URL(PARCEL_QUERY_URL);
  url.searchParams.set("where", where);
  url.searchParams.set("outFields", "OBJECTID,LocalParcelID,StateParcelID");
  url.searchParams.set("returnGeometry", "false");
  url.searchParams.set("resultRecordCount", String(PAGE_SIZE));
  url.searchParams.set("orderByFields", orderByFields(where));
  url.searchParams.set("f", "json");

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(QUERY_TIMEOUT_MS) });
  } catch {
    return null;
  }

  if (!response.ok) {
    return null;
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return null;
  }

  return parseParcelRows(body);
}

function parseParcelRows(body: unknown): ParcelRow[] | null {
  if (!body || typeof body !== "object" || "error" in body) {
    return null;
  }
  if (!("features" in body) || !Array.isArray(body.features)) {
    return [];
  }

  const rows: ParcelRow[] = [];
  for (const feature of body.features) {
    const row = parseParcelRow(feature);
    if (row) {
      rows.push(row);
    }
  }
  return rows;
}

function parseParcelRow(feature: unknown): ParcelRow | null {
  if (!feature || typeof feature !== "object" || !("attributes" in feature)) {
    return null;
  }
  const attributes = feature.attributes;
  if (!attributes || typeof attributes !== "object") {
    return null;
  }

  const record = attributes as Record<string, unknown>;
  const objectId = readObjectId(record.OBJECTID ?? record.objectId);
  if (objectId === null) {
    return null;
  }

  return {
    objectId,
    localId: readId(record.LocalParcelID ?? record.localParcelId),
    stateId: readId(record.StateParcelID ?? record.stateParcelId),
  };
}

function readObjectId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return parsed > 0 ? parsed : null;
  }
  return null;
}

function readId(value: unknown): string {
  return typeof value === "string" ? value : "";
}

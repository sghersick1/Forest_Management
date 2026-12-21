"use server";

import { PARCEL_QUERY_URL } from "@/app/lib/parcels/parcels";
import { createClient } from "@/app/lib/supabase/server";

const QUERY_TIMEOUT_MS = 8_000;

export type ParcelMatch = {
  x: number;
  y: number;
  extent_xmin: number;
  extent_ymin: number;
  extent_xmax: number;
  extent_ymax: number;
};

export type LocateParcelResult =
  | { ok: true; match: ParcelMatch }
  | { ok: false; error: string };

/** Loads one Ohio parcel extent so the map can zoom to it. */
export async function locateParcel(objectId: number): Promise<LocateParcelResult> {
  if (!Number.isInteger(objectId) || objectId <= 0) {
    return { ok: false, error: "Could not find that parcel." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const authId = data?.claims.sub;
  if (error || typeof authId !== "string") {
    return { ok: false, error: "Could not find that parcel." };
  }

  const url = new URL(PARCEL_QUERY_URL);
  url.searchParams.set("objectIds", String(objectId));
  url.searchParams.set("returnExtentOnly", "true");
  url.searchParams.set("outSR", "4326");
  url.searchParams.set("f", "json");

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(QUERY_TIMEOUT_MS) });
  } catch {
    return { ok: false, error: "Could not find that parcel." };
  }

  if (!response.ok) {
    return { ok: false, error: "Could not find that parcel." };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: "Could not find that parcel." };
  }

  const match = extentMatch(body);
  if (!match) {
    return { ok: false, error: "Could not find that parcel." };
  }
  return { ok: true, match };
}

function extentMatch(body: unknown): ParcelMatch | null {
  if (!body || typeof body !== "object" || "error" in body) {
    return null;
  }
  if (!("extent" in body) || !body.extent || typeof body.extent !== "object") {
    return null;
  }

  const extent = body.extent as Record<string, unknown>;
  const extent_xmin = finiteNumber(extent.xmin);
  const extent_ymin = finiteNumber(extent.ymin);
  const extent_xmax = finiteNumber(extent.xmax);
  const extent_ymax = finiteNumber(extent.ymax);
  if (
    extent_xmin === null ||
    extent_ymin === null ||
    extent_xmax === null ||
    extent_ymax === null
  ) {
    return null;
  }

  return {
    x: (extent_xmin + extent_xmax) / 2,
    y: (extent_ymin + extent_ymax) / 2,
    extent_xmin,
    extent_ymin,
    extent_xmax,
    extent_ymax,
  };
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

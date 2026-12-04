import type { SupabaseClient } from "@supabase/supabase-js";
import { parseFeatureId } from "@/lib/maps/map-features";

export type StandDocument = {
  projectId: number;
  mapFeatureId: string;
  content: unknown[];
  editedAt: string;
};

type StandDocumentRow = {
  project_id: number;
  map_feature_id: string;
  content: unknown;
  edited_at: string;
};

export async function getStandDocument(
  projectId: number,
  mapFeatureId: string,
  supabase: SupabaseClient,
  signal?: AbortSignal,
): Promise<StandDocument | null> {
  const query = supabase
    .from("stand_documents")
    .select("project_id, map_feature_id, content, edited_at")
    .eq("project_id", projectId)
    .eq("map_feature_id", mapFeatureId);
  const { data, error } = await (signal ? query.abortSignal(signal) : query).maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as StandDocumentRow;
  if (!Array.isArray(row.content)) {
    throw new Error("Stand document content must be a BlockNote block list.");
  }
  return {
    projectId: row.project_id,
    mapFeatureId: row.map_feature_id,
    content: row.content,
    editedAt: row.edited_at,
  };
}

// Saves the whole block list for one stand. The same row the plan page writes.
export async function writeStandDocument(
  projectId: number,
  mapFeatureId: string,
  content: unknown[],
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(projectId) || projectId <= 0 || !mapFeatureId) throw new Error("Invalid stand document.");
  if (!Array.isArray(content)) throw new Error("Stand document content must be a BlockNote block list.");
  const { error } = await supabase.from("stand_documents").upsert(
    { project_id: projectId, map_feature_id: mapFeatureId, content, edited_at: new Date().toISOString() },
    { onConflict: "project_id,map_feature_id" },
  );
  if (error) throw new Error(error.message);
}

function headingText(content: unknown): string | undefined {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return;
  let text = "";
  for (const item of content) {
    if (typeof item === "string") {
      text += item;
      continue;
    }
    if (!item || typeof item !== "object" || typeof (item as { text?: unknown }).text !== "string") return;
    text += (item as { text: string }).text;
  }
  return text;
}

// Heading labels already stored on the stand. Comparison ignores case and surrounding spaces.
export function standAttributeNames(content: unknown[]): string[] {
  const names: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object" || (block as { type?: unknown }).type !== "heading") continue;
    const text = headingText((block as { content?: unknown }).content)?.trim();
    if (text) names.push(text);
  }
  return names;
}

const reservedStandAttributeNames = ["title", "description"];

export function isStandAttributeNameTaken(names: readonly string[], name: string): boolean {
  const key = name.trim().toLowerCase();
  if (!key) return false;
  if (reservedStandAttributeNames.includes(key)) return true;
  return names.some((label) => label.trim().toLowerCase() === key);
}

// One text attribute is a heading and the paragraph under it.
export function standAttributeBlocks(name: string, value: string): unknown[] {
  const label = name.trim();
  if (!label) throw new Error("Attribute name is required.");
  const text = value.trim();
  return [
    { type: "heading", props: { level: 2 }, content: label },
    text ? { type: "paragraph", content: text } : { type: "paragraph" },
  ];
}

// Adds the attribute to the stand's document, creating the row when none exists.
export async function appendStandAttribute(
  projectId: number,
  mapFeatureId: string,
  name: string,
  value: string,
  supabase: SupabaseClient,
): Promise<unknown[]> {
  parseFeatureId(mapFeatureId);
  const existing = await getStandDocument(projectId, mapFeatureId, supabase);
  if (isStandAttributeNameTaken(standAttributeNames(existing?.content ?? []), name)) {
    throw new Error("Attribute already exists.");
  }
  const blocks = standAttributeBlocks(name, value);
  const content = [...(existing?.content ?? []), ...blocks];
  await writeStandDocument(projectId, mapFeatureId, content, supabase);
  return content;
}

export async function getStandDocuments(
  projectId: number,
  supabase: SupabaseClient,
): Promise<Record<string, unknown[]>> {
  const { data, error } = await supabase
    .from("stand_documents")
    .select("map_feature_id, content")
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);
  const documents: Record<string, unknown[]> = {};
  for (const row of (data ?? []) as StandDocumentRow[]) {
    documents[row.map_feature_id] = Array.isArray(row.content) ? row.content : [];
  }
  return documents;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { parseFeatureId } from "@/app/lib/maps/map-features";

export type FeatureDocument = {
  projectId: number;
  mapFeatureId: string;
  content: unknown[];
  editedAt: string;
};

type FeatureDocumentRow = {
  project_id: number;
  map_feature_id: string;
  content: unknown;
  edited_at: string;
};

export async function getFeatureDocument(
  projectId: number,
  mapFeatureId: string,
  supabase: SupabaseClient,
  signal?: AbortSignal,
): Promise<FeatureDocument | null> {
  const query = supabase
    .from("feature_documents")
    .select("project_id, map_feature_id, content, edited_at")
    .eq("project_id", projectId)
    .eq("map_feature_id", mapFeatureId);
  const { data, error } = await (signal ? query.abortSignal(signal) : query).maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as FeatureDocumentRow;
  if (!Array.isArray(row.content)) {
    throw new Error("Feature document content must be a BlockNote block list.");
  }
  return {
    projectId: row.project_id,
    mapFeatureId: row.map_feature_id,
    content: row.content,
    editedAt: row.edited_at,
  };
}

// Saves the whole block list for one feature. The same row the plan page writes.
export async function writeFeatureDocument(
  projectId: number,
  mapFeatureId: string,
  content: unknown[],
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(projectId) || projectId <= 0 || !mapFeatureId) throw new Error("Invalid feature document.");
  if (!Array.isArray(content)) throw new Error("Feature document content must be a BlockNote block list.");
  const { error } = await supabase.from("feature_documents").upsert(
    { project_id: projectId, map_feature_id: mapFeatureId, content, edited_at: new Date().toISOString() },
    { onConflict: "project_id,map_feature_id" },
  );
  if (error) throw new Error(error.message);
}

export function featureAttributeHeadingText(content: unknown): string | undefined {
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

// Heading labels already stored on the feature. Comparison ignores case and surrounding spaces.
export function featureAttributeNames(content: unknown[]): string[] {
  const names: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== "object" || (block as { type?: unknown }).type !== "heading") continue;
    const text = featureAttributeHeadingText((block as { content?: unknown }).content)?.trim();
    if (text) names.push(text);
  }
  return names;
}

const reservedFeatureAttributeNames = ["title", "description"];

export function isFeatureAttributeNameTaken(names: readonly string[], name: string): boolean {
  const key = name.trim().toLowerCase();
  if (!key) return false;
  if (reservedFeatureAttributeNames.includes(key)) return true;
  return names.some((label) => label.trim().toLowerCase() === key);
}

// One text attribute is a heading and the paragraph under it.
export function featureAttributeBlocks(name: string, value: string): unknown[] {
  const label = name.trim();
  if (!label) throw new Error("Attribute name is required.");
  const text = value.trim();
  return [
    { type: "heading", props: { level: 2 }, content: label },
    text ? { type: "paragraph", content: text } : { type: "paragraph" },
  ];
}

// Adds the attribute to the feature's document, creating the row when none exists.
export async function appendFeatureAttribute(
  projectId: number,
  mapFeatureId: string,
  name: string,
  value: string,
  supabase: SupabaseClient,
): Promise<unknown[]> {
  parseFeatureId(mapFeatureId);
  const existing = await getFeatureDocument(projectId, mapFeatureId, supabase);
  if (isFeatureAttributeNameTaken(featureAttributeNames(existing?.content ?? []), name)) {
    throw new Error("Attribute already exists.");
  }
  const blocks = featureAttributeBlocks(name, value);
  const content = [...(existing?.content ?? []), ...blocks];
  await writeFeatureDocument(projectId, mapFeatureId, content, supabase);
  return content;
}

function isHeadingBlock(value: unknown): value is { type: "heading"; props?: Record<string, unknown>; content?: unknown } {
  return value !== null && typeof value === "object" && (value as { type?: unknown }).type === "heading";
}

function attributeHeadingLevel(block: { props?: Record<string, unknown> }) {
  switch (block.props?.level) {
    case 2: return 2;
    case 3: return 3;
    case 4: return 4;
    case 5: return 5;
    case 6: return 6;
    default: return 1;
  }
}

// Heading plus the blocks that sit under it until the next same-or-higher heading.
export function featureAttributeRange(content: unknown[], headingIndex: number): { start: number; end: number } | null {
  const heading = content[headingIndex];
  if (!isHeadingBlock(heading)) return null;
  const level = attributeHeadingLevel(heading);
  let end = headingIndex + 1;
  while (end < content.length) {
    const block = content[end];
    if (isHeadingBlock(block) && attributeHeadingLevel(block) <= level) break;
    end += 1;
  }
  return { start: headingIndex, end };
}

// Renames one attribute heading. Blank and taken names are rejected.
export function renameFeatureAttributeContent(content: unknown[], headingIndex: number, name: string): unknown[] {
  const label = name.trim();
  if (!label) throw new Error("Attribute name is required.");
  const heading = content[headingIndex];
  if (!isHeadingBlock(heading)) throw new Error("Attribute heading not found.");
  const current = featureAttributeHeadingText(heading.content)?.trim().toLowerCase() ?? "";
  if (label.toLowerCase() !== current && isFeatureAttributeNameTaken(featureAttributeNames(content), label)) {
    throw new Error("Attribute already exists.");
  }
  return content.map((block, index) => (index === headingIndex ? { ...heading, content: label } : block));
}

// Removes one attribute heading and the blocks under it.
export function deleteFeatureAttributeContent(content: unknown[], headingIndex: number): unknown[] {
  const range = featureAttributeRange(content, headingIndex);
  if (!range) throw new Error("Attribute heading not found.");
  return [...content.slice(0, range.start), ...content.slice(range.end)];
}

export async function getFeatureDocuments(
  projectId: number,
  supabase: SupabaseClient,
): Promise<Record<string, unknown[]>> {
  const { data, error } = await supabase
    .from("feature_documents")
    .select("map_feature_id, content")
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);
  const documents: Record<string, unknown[]> = {};
  for (const row of (data ?? []) as FeatureDocumentRow[]) {
    documents[row.map_feature_id] = Array.isArray(row.content) ? row.content : [];
  }
  return documents;
}

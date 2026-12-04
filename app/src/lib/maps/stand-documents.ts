import type { SupabaseClient } from "@supabase/supabase-js";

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

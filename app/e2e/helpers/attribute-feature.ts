/*
 * One polygon the attribute e2e can open by id.
 * Clears that feature's document so each test starts with no attributes.
 */

import { createClient } from "@supabase/supabase-js";

const localDemoServiceRole =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

export const attributeFeatureId = "a11eb000-0000-4000-8000-000000000001";
export const attributeFeatureName = "E2E Attribute Feature";

const geometry = {
  type: "Polygon",
  coordinates: [
    [
      [-81.301, 41.612],
      [-81.3, 41.612],
      [-81.3, 41.613],
      [-81.301, 41.613],
      [-81.301, 41.612],
    ],
  ],
};

export function attributeMapPath(projectId: string) {
  return `/projects/${projectId}/map?feature=${attributeFeatureId}`;
}

export function attributePlanPath(projectId: string) {
  return `/projects/${projectId}/plan?feature=${attributeFeatureId}`;
}

export async function resetAttributeFeature(projectId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? localDemoServiceRole;
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const mapId = Number(projectId);

  const removed = await supabase
    .from("map_features")
    .delete()
    .eq("map_id", mapId)
    .eq("name", attributeFeatureName)
    .neq("id", attributeFeatureId);
  if (removed.error) throw new Error(removed.error.message);

  const saved = await supabase.from("map_features").upsert(
    {
      id: attributeFeatureId,
      map_id: mapId,
      name: attributeFeatureName,
      description: "",
      geometry,
    },
    { onConflict: "id" },
  );
  if (saved.error) throw new Error(saved.error.message);

  const cleared = await supabase
    .from("feature_documents")
    .delete()
    .eq("project_id", mapId)
    .eq("map_feature_id", attributeFeatureId);
  if (cleared.error) throw new Error(cleared.error.message);
}

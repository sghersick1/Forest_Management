"use server";

/*
 * Server actions for stand plan documents.
 * Saves the block list for one map feature.
 * Creating a text attribute appends it to that same document.
 */

import { createClient } from "@/app/lib/supabase/server";
import { appendStandAttribute, writeStandDocument } from "@/app/lib/maps/stand-documents";

// Saves the whole block list for one stand's document.
export async function saveStandDocument(projectId: number, mapFeatureId: string, content: unknown[]) {
  const supabase = await createClient();
  await writeStandDocument(projectId, mapFeatureId, content, supabase);
}

// Stores a text attribute on the stand document and returns the full block list.
export async function createStandAttribute(
  projectId: number,
  mapFeatureId: string,
  name: string,
  value: string,
) {
  const supabase = await createClient();
  return appendStandAttribute(projectId, mapFeatureId, name, value, supabase);
}

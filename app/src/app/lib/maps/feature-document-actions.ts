"use server";

/*
 * Server actions for feature plan documents.
 * Saves the block list for one map feature.
 * Creating a text attribute appends it to that same document.
 */

import { createClient } from "@/app/lib/supabase/server";
import { appendFeatureAttribute, writeFeatureDocument } from "@/app/lib/maps/feature-documents";

// Saves the whole block list for one feature's document.
export async function saveFeatureDocument(projectId: number, mapFeatureId: string, content: unknown[]) {
  const supabase = await createClient();
  await writeFeatureDocument(projectId, mapFeatureId, content, supabase);
}

// Stores a text attribute on the feature document and returns the full block list.
export async function createFeatureAttribute(
  projectId: number,
  mapFeatureId: string,
  name: string,
  value: string,
) {
  const supabase = await createClient();
  return appendFeatureAttribute(projectId, mapFeatureId, name, value, supabase);
}

"use server";

/*
 * Server actions for stand plan documents.
 * Saves the block list for one map feature.
 */

import { createClient } from "@/lib/supabase/server";
import { writeStandDocument } from "@/lib/maps/stand-documents";

// Saves the whole block list for one stand's document.
export async function saveStandDocument(projectId: number, mapFeatureId: string, content: unknown[]) {
  const supabase = await createClient();
  await writeStandDocument(projectId, mapFeatureId, content, supabase);
}

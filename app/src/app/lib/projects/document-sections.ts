/*
 * Database reads for a project's document sections.
 * The writes are server actions in project-document-sections.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectDocumentSection = {
  id: string;
  title: string;
  content: unknown[];
};

export type ProjectDocumentSectionRow = {
  id: string;
  title: string;
  content: unknown;
};

export function toDocumentSection(row: ProjectDocumentSectionRow): ProjectDocumentSection {
  return {
    id: row.id,
    title: row.title,
    content: Array.isArray(row.content) ? row.content : [],
  };
}

// The project's sections in document order.
export async function getProjectDocumentSections(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ProjectDocumentSection[]> {
  const { data, error } = await supabase
    .from("project_document_sections")
    .select("id, title, content")
    .eq("project_id", projectId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as ProjectDocumentSectionRow[]).map(toDocumentSection);
}

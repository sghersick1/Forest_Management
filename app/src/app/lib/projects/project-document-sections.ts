"use server";

import { createClient } from "@/app/lib/supabase/server";
import { toDocumentSection, type ProjectDocumentSection, type ProjectDocumentSectionRow } from "@/app/lib/projects/document-sections";

export type { ProjectDocumentSection };

export async function createProjectDocumentSection(projectId: number): Promise<ProjectDocumentSection> {
  if (!Number.isInteger(projectId) || projectId <= 0) throw new Error("Invalid project.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_document_sections")
    .insert({ project_id: projectId })
    .select("id, title, content")
    .single();
  if (error) throw new Error(error.message);
  return toDocumentSection(data as ProjectDocumentSectionRow);
}

export async function updateProjectDocumentSection(
  projectId: number,
  id: string,
  patch: { title?: string; content?: unknown[] },
): Promise<void> {
  if (!Number.isInteger(projectId) || projectId <= 0 || !id) throw new Error("Invalid project document section.");
  const update: { title?: string; content?: unknown[]; edited_at: string } = {
    edited_at: new Date().toISOString(),
  };
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (!title) throw new Error("Section title must not be blank.");
    update.title = title;
  }
  if (patch.content !== undefined) update.content = patch.content;

  const supabase = await createClient();
  const { error } = await supabase
    .from("project_document_sections")
    .update(update)
    .eq("project_id", projectId)
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error(error.message);
}

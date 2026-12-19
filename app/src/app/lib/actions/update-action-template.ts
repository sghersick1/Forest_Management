"use server";

/*
 * Server actions for the signed-in user's action templates.
 */

import {
  applyActionTemplate as writeApply,
  createActionTemplate as writeCreate,
  deleteActionTemplate as writeDelete,
  listActionTemplates as writeList,
  unsyncAction as writeUnsync,
  type ActionTemplateRecord,
  type AppliedActionTemplate,
  type CreatedActionTemplate,
} from "@/app/lib/actions/action-templates";
import { createClient } from "@/app/lib/supabase/server";

export async function listProjectActionTemplates(): Promise<ActionTemplateRecord[]> {
  const supabase = await createClient();
  return writeList(supabase);
}

export async function createProjectActionTemplate(
  projectId: number,
  actionId: number,
): Promise<CreatedActionTemplate> {
  const supabase = await createClient();
  return writeCreate(projectId, actionId, supabase);
}

export async function applyProjectActionTemplate(
  projectId: number,
  actionId: number,
  templateId: number,
): Promise<AppliedActionTemplate> {
  const supabase = await createClient();
  return writeApply(projectId, actionId, templateId, supabase);
}

export async function unsyncProjectAction(projectId: number, actionId: number): Promise<void> {
  const supabase = await createClient();
  await writeUnsync(projectId, actionId, supabase);
}

export async function deleteProjectActionTemplate(templateId: number): Promise<void> {
  const supabase = await createClient();
  await writeDelete(templateId, supabase);
}

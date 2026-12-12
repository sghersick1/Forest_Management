/*
 * Database reads and writes for the signed-in user's action templates.
 * A template is private. Applying it copies its text and resource links onto one action.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ActionTemplateRecord = {
  id: number;
  name: string;
  description: string;
  editedAt: string;
  useCount: number;
  resourceCount: number;
};

export type CreatedActionTemplate = ActionTemplateRecord & {
  resourceIds: number[];
};

export type AppliedActionTemplate = {
  name: string;
  description: string;
  editedAt: string;
  templateId: number;
  resourceIds: number[];
};

type TemplateListRow = {
  id: number;
  name: string;
  description: string;
  edited_at: string;
  use_count: number;
  resource_count: number;
};

type CreatedTemplateRow = {
  id: number;
  name: string;
  description: string;
  edited_at: string;
  use_count: number;
  resource_count: number;
  resource_ids: number[];
};

type AppliedTemplateRow = {
  name: string;
  description: string;
  edited_at: string;
  template_id: number;
  resource_ids: number[];
};

function assertIds(ids: number[], message: string) {
  if (ids.some((id) => !Number.isInteger(id))) throw new Error(message);
}

function resourceIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is number => typeof id === "number" && Number.isInteger(id));
}

function toRecord(row: TemplateListRow): ActionTemplateRecord {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    editedAt: row.edited_at,
    useCount: Number(row.use_count),
    resourceCount: Number(row.resource_count),
  };
}

// The caller's templates, newest edit first, with use and resource counts.
export async function listActionTemplates(
  supabase: SupabaseClient,
): Promise<ActionTemplateRecord[]> {
  const { data, error } = await supabase.rpc("list_action_templates");
  if (error) throw new Error(error.message);
  return ((data ?? []) as TemplateListRow[]).map(toRecord);
}

// Saves the open action as a template and links that action as its first use.
export async function createActionTemplate(
  projectId: number,
  actionId: number,
  supabase: SupabaseClient,
): Promise<CreatedActionTemplate> {
  assertIds([projectId, actionId], "Invalid action.");
  const { data, error } = await supabase.rpc("create_action_template", {
    target_project: projectId,
    target_action: actionId,
  });
  if (error) throw new Error(error.message);
  const row = data as CreatedTemplateRow;
  return {
    ...toRecord(row),
    resourceIds: resourceIds(row.resource_ids),
  };
}

// Replaces the open action's title, description, and resource links with the template.
export async function applyActionTemplate(
  projectId: number,
  actionId: number,
  templateId: number,
  supabase: SupabaseClient,
): Promise<AppliedActionTemplate> {
  assertIds([projectId, actionId, templateId], "Invalid action.");
  const { data, error } = await supabase.rpc("apply_action_template", {
    target_project: projectId,
    target_action: actionId,
    target_template: templateId,
  });
  if (error) throw new Error(error.message);
  const row = data as AppliedTemplateRow;
  return {
    name: row.name,
    description: row.description,
    editedAt: row.edited_at,
    templateId: row.template_id,
    resourceIds: resourceIds(row.resource_ids),
  };
}

// Detaches the action. Title, description, and resource links stay.
export async function unsyncAction(
  projectId: number,
  actionId: number,
  supabase: SupabaseClient,
): Promise<void> {
  assertIds([projectId, actionId], "Invalid action.");
  const { error } = await supabase.rpc("unsync_action", {
    target_project: projectId,
    target_action: actionId,
  });
  if (error) throw new Error(error.message);
}

// Deletes the template and detaches every use.
export async function deleteActionTemplate(
  templateId: number,
  supabase: SupabaseClient,
): Promise<void> {
  assertIds([templateId], "Invalid template.");
  const { error } = await supabase.rpc("delete_action_template", {
    target_template: templateId,
  });
  if (error) throw new Error(error.message);
}

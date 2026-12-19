/*
 * Database reads for one project's actions.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { parseActionStatus, type ActionStatus } from "@/app/lib/actions/action-status";

export type ProjectAction = {
  id: number;
  name: string;
  description: string;
  status: ActionStatus;
  editedAt: string;
  templateId: number | null;
};

type ActionRow = {
  id: number;
  name: string;
  description: string;
  status: string;
  edited_at: string;
  template_id: number | null;
};

const actionColumns = "id, name, description, status, edited_at, template_id";

function toProjectAction(row: ActionRow): ProjectAction {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: parseActionStatus(row.status),
    editedAt: row.edited_at,
    templateId: row.template_id,
  };
}

// The project's actions in plan order. Feature links are not loaded.
export async function getProjectActions(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ProjectAction[]> {
  const { data, error } = await supabase
    .from("actions")
    .select(actionColumns)
    .eq("project_id", projectId)
    .order("id", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as ActionRow[]).map(toProjectAction);
}

// Creates an untitled planned action with no description or feature links.
export async function insertProjectAction(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ProjectAction> {
  if (!Number.isInteger(projectId)) throw new Error("Invalid project.");
  const { data, error } = await supabase
    .from("actions")
    .insert({ project_id: projectId, name: "Untitled action", status: "planned", description: "" })
    .select(actionColumns)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return toProjectAction(data as ActionRow);
}

// Deletes one action. Its feature and resource links cascade.
export async function removeProjectAction(
  projectId: number,
  id: number,
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(projectId) || !Number.isInteger(id)) throw new Error("Invalid action.");
  const { error } = await supabase.from("actions").delete().eq("project_id", projectId).eq("id", id);

  if (error) {
    throw new Error(error.message);
  }
}

// Updates the name of one action. Description stays as it is.
export async function renameProjectAction(
  projectId: number,
  id: number,
  name: string,
  supabase: SupabaseClient,
): Promise<void> {
  const nextName = name.trim();
  if (!Number.isInteger(id) || nextName === "") {
    throw new Error("Action name must be a non-empty string.");
  }

  const { error } = await supabase
    .from("actions")
    .update({
      name: nextName,
      edited_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("project_id", projectId)
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }
}

// Updates the description of one action. The name stays as it is.
export async function describeProjectAction(
  projectId: number,
  id: number,
  description: string,
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(id) || typeof description !== "string") {
    throw new Error("Action description must be a string.");
  }

  const { error } = await supabase
    .from("actions")
    .update({
      description,
      edited_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("project_id", projectId)
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }
}

// Updates the status of one action. Any project member may call this.
export async function statusProjectAction(
  projectId: number,
  id: number,
  status: ActionStatus,
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(id)) {
    throw new Error("Invalid action.");
  }

  const { error } = await supabase.rpc("set_action_status", {
    target_project: projectId,
    target_action: id,
    next_status: status,
  });

  if (error) {
    throw new Error(error.message);
  }
}

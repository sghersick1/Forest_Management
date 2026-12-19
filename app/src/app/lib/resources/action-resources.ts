/*
 * Database reads and writes for action_resources.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActionResourceLink } from "@/app/lib/resources/action-resource-links";

type ActionResourceRow = {
  action_id: number;
  resource_id: number;
};

export async function getActionResources(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ActionResourceLink[]> {
  if (!Number.isInteger(projectId)) {
    throw new Error("Action resources need a project.");
  }

  const { data, error } = await supabase
    .from("action_resources")
    .select("action_id, resource_id")
    .eq("project_id", projectId)
    .order("action_id", { ascending: true });

  if (error) throw new Error(error.message);

  return ((data ?? []) as ActionResourceRow[]).map((row) => ({
    actionId: row.action_id,
    resourceId: row.resource_id,
  }));
}

export async function linkActionResource(
  projectId: number,
  actionId: number,
  resourceId: number,
  supabase: SupabaseClient,
): Promise<void> {
  assertLink(projectId, actionId, resourceId);
  const { error } = await supabase.from("action_resources").insert({
    action_id: actionId,
    project_id: projectId,
    resource_id: resourceId,
  });
  if (error) {
    if (error.code === "23505") return;
    throw new Error(error.message);
  }
}

export async function unlinkActionResource(
  projectId: number,
  actionId: number,
  resourceId: number,
  supabase: SupabaseClient,
): Promise<void> {
  assertLink(projectId, actionId, resourceId);
  const { error } = await supabase
    .from("action_resources")
    .delete()
    .eq("project_id", projectId)
    .eq("action_id", actionId)
    .eq("resource_id", resourceId);
  if (error) throw new Error(error.message);
}

function assertLink(projectId: number, actionId: number, resourceId: number) {
  if (
    !Number.isInteger(projectId) ||
    !Number.isInteger(actionId) ||
    !Number.isInteger(resourceId)
  ) {
    throw new Error("Invalid action resource link.");
  }
}

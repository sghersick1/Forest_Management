"use server";

/*
 * Server actions for one project's actions.
 * Each write updates one action, or one action_features row.
 */

import { createClient } from "@/app/lib/supabase/server";
import {
  describeProjectAction as writeActionDescription,
  insertProjectAction,
  removeProjectAction,
  renameProjectAction as writeActionName,
  statusProjectAction as writeActionStatus,
} from "@/app/lib/actions/actions";
import { isActionStatus, type ActionStatus } from "@/app/lib/actions/action-status";
import {
  linkActionFeature as writeActionFeatureLink,
  unlinkActionFeature as writeActionFeatureUnlink,
} from "@/app/lib/actions/action-features";

// Updates the name of one action.
export async function renameProjectAction(projectId: number, id: number, name: string) {
  const supabase = await createClient();
  await writeActionName(projectId, id, name, supabase);
}

// Updates the description of one action.
export async function describeProjectAction(
  projectId: number,
  id: number,
  description: string,
) {
  const supabase = await createClient();
  await writeActionDescription(projectId, id, description, supabase);
}

// Updates the status of one action. Any project member may change it.
export async function statusProjectAction(
  projectId: number,
  id: number,
  status: ActionStatus,
) {
  if (!isActionStatus(status)) throw new Error("Invalid status.");
  const supabase = await createClient();
  await writeActionStatus(projectId, id, status, supabase);
}

// Links one feature to one action.
export async function linkProjectActionFeature(
  projectId: number,
  actionId: number,
  featureId: string,
) {
  const supabase = await createClient();
  await writeActionFeatureLink(projectId, actionId, featureId, supabase);
}

// Removes one feature from one action.
export async function unlinkProjectActionFeature(
  projectId: number,
  actionId: number,
  featureId: string,
) {
  const supabase = await createClient();
  await writeActionFeatureUnlink(projectId, actionId, featureId, supabase);
}

// Creates an untitled action with no description or feature links.
export async function createProjectAction(projectId: number) {
  const supabase = await createClient();
  return insertProjectAction(projectId, supabase);
}

// Deletes an action and its cascading feature links, scoped by project membership.
export async function deleteProjectAction(projectId: number, id: number) {
  const supabase = await createClient();
  await removeProjectAction(projectId, id, supabase);
}

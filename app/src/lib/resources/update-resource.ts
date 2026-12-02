"use server";

/*
 * Server actions for project link resources and action links.
 */

import { createClient } from "@/lib/supabase/server";
import {
  linkActionResource as writeActionResourceLink,
  unlinkActionResource as writeActionResourceUnlink,
} from "@/lib/resources/action-resources";
import {
  createLinkResource as writeLinkResource,
  deleteResource as writeDeleteResource,
  updateLinkResource as writeUpdateLinkResource,
  type ProjectResource,
} from "@/lib/resources/resources";

export async function createProjectLinkResource(
  projectId: number,
  input: { title: string; url: string; description?: string },
): Promise<ProjectResource> {
  const supabase = await createClient();
  return writeLinkResource(projectId, input, supabase);
}

export async function updateProjectLinkResource(
  projectId: number,
  id: number,
  input: { title: string; url: string; description?: string },
): Promise<void> {
  const supabase = await createClient();
  await writeUpdateLinkResource(projectId, id, input, supabase);
}

export async function deleteProjectResource(projectId: number, id: number): Promise<void> {
  const supabase = await createClient();
  await writeDeleteResource(projectId, id, supabase);
}

export async function linkProjectActionResource(
  projectId: number,
  actionId: number,
  resourceId: number,
): Promise<void> {
  const supabase = await createClient();
  await writeActionResourceLink(projectId, actionId, resourceId, supabase);
}

export async function unlinkProjectActionResource(
  projectId: number,
  actionId: number,
  resourceId: number,
): Promise<void> {
  const supabase = await createClient();
  await writeActionResourceUnlink(projectId, actionId, resourceId, supabase);
}

export async function createAndLinkProjectResource(
  projectId: number,
  actionId: number,
  input: { title: string; url: string; description?: string },
): Promise<ProjectResource> {
  const supabase = await createClient();
  const resource = await writeLinkResource(projectId, input, supabase);
  await writeActionResourceLink(projectId, actionId, resource.id, supabase);
  return resource;
}

"use server";

/*
 * Server actions for attaching resources to actions.
 * The library is the caller's own resources. A link belongs to one project.
 */

import { createClient } from "@/app/lib/supabase/server";
import {
  linkActionResource as writeActionResourceLink,
  unlinkActionResource as writeActionResourceUnlink,
} from "@/app/lib/resources/action-resources";
import {
  createAndLinkResource as writeResourceAndLink,
  renameResource as writeRenameResource,
  type ProjectResource,
} from "@/app/lib/resources/resources";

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
  return writeResourceAndLink(projectId, actionId, input, supabase);
}

export async function renameProjectResource(
  resourceId: number,
  title: string,
): Promise<string> {
  const supabase = await createClient();
  return writeRenameResource(resourceId, title, supabase);
}

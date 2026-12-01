/*
 * Database reads and writes for project resources.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeResourceTitle } from "@/lib/resources/resource-title";
import { normalizeResourceUrl } from "@/lib/resources/resource-url";
import type { ResourceRecord } from "@/lib/resources/resource-visibility";

export type ProjectResource = ResourceRecord & {
  kind: "link";
  description: string;
  createdAt: string;
  editedAt: string;
};

type ResourceRow = {
  id: number;
  owner_id: string;
  kind: string;
  title: string;
  description: string;
  url: string;
  created_at: string;
  edited_at: string;
};

function mapRow(row: ResourceRow): ProjectResource {
  return {
    id: row.id,
    ownerId: row.owner_id,
    kind: "link",
    title: row.title,
    description: row.description,
    url: row.url,
    createdAt: row.created_at,
    editedAt: row.edited_at,
  };
}

// Resources the caller owns in this project (personal library).
export async function getOwnedResources(
  projectId: number,
  ownerId: string,
  supabase: SupabaseClient,
): Promise<ProjectResource[]> {
  if (!Number.isInteger(projectId) || !ownerId) {
    throw new Error("Resources need a project and owner.");
  }

  const { data, error } = await supabase
    .from("resources")
    .select("id, owner_id, kind, title, description, url, created_at, edited_at")
    .eq("project_id", projectId)
    .eq("owner_id", ownerId)
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as ResourceRow[]).map(mapRow);
}

// Resources visible in the project (owned or linked to an action).
export async function getProjectResources(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ProjectResource[]> {
  if (!Number.isInteger(projectId)) {
    throw new Error("Resources need a project.");
  }

  const { data, error } = await supabase
    .from("resources")
    .select("id, owner_id, kind, title, description, url, created_at, edited_at")
    .eq("project_id", projectId)
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as ResourceRow[]).map(mapRow);
}

export async function createLinkResource(
  projectId: number,
  input: { title: string; url: string; description?: string },
  supabase: SupabaseClient,
): Promise<ProjectResource> {
  if (!Number.isInteger(projectId)) throw new Error("Invalid project.");
  const title = normalizeResourceTitle(input.title);
  const url = normalizeResourceUrl(input.url);
  if (!title) throw new Error("Resource title is required.");
  if (!url) throw new Error("Resource URL must be http or https.");
  const description =
    typeof input.description === "string" ? input.description.trim() : "";

  const { data, error } = await supabase
    .from("resources")
    .insert({
      project_id: projectId,
      kind: "link",
      title,
      url,
      description,
    })
    .select("id, owner_id, kind, title, description, url, created_at, edited_at")
    .single();

  if (error) throw new Error(error.message);
  return mapRow(data as ResourceRow);
}

export async function updateLinkResource(
  projectId: number,
  id: number,
  input: { title: string; url: string; description?: string },
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(projectId) || !Number.isInteger(id)) {
    throw new Error("Invalid resource.");
  }
  const title = normalizeResourceTitle(input.title);
  const url = normalizeResourceUrl(input.url);
  if (!title) throw new Error("Resource title is required.");
  if (!url) throw new Error("Resource URL must be http or https.");
  const description =
    typeof input.description === "string" ? input.description.trim() : "";

  const { error } = await supabase
    .from("resources")
    .update({
      title,
      url,
      description,
      edited_at: new Date().toISOString(),
    })
    .eq("project_id", projectId)
    .eq("id", id);

  if (error) throw new Error(error.message);
}

export async function deleteResource(
  projectId: number,
  id: number,
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(projectId) || !Number.isInteger(id)) {
    throw new Error("Invalid resource.");
  }
  const { error } = await supabase
    .from("resources")
    .delete()
    .eq("project_id", projectId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

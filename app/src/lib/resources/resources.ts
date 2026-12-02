/*
 * Database reads and writes for resources.
 * A resource belongs to its owner, not to a project. Projects only link to it.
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

const resourceColumns = "id, owner_id, kind, title, description, url, created_at, edited_at";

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

// Resources the caller owns, across every project (personal library).
export async function getOwnedResources(
  ownerId: string,
  supabase: SupabaseClient,
): Promise<ProjectResource[]> {
  if (!ownerId) throw new Error("Resources need an owner.");

  const { data, error } = await supabase
    .from("resources")
    .select(resourceColumns)
    .eq("owner_id", ownerId)
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);
  return ((data ?? []) as ResourceRow[]).map(mapRow);
}

// Resources attached to an action in this project, whoever owns them.
export async function getLinkedProjectResources(
  projectId: number,
  supabase: SupabaseClient,
): Promise<ProjectResource[]> {
  if (!Number.isInteger(projectId)) throw new Error("Resources need a project.");

  const { data, error } = await supabase
    .from("action_resources")
    .select(`resources(${resourceColumns})`)
    .eq("project_id", projectId);

  if (error) throw new Error(error.message);

  const resources: ProjectResource[] = [];
  for (const row of (data ?? []) as unknown as { resources: ResourceRow | ResourceRow[] | null }[]) {
    const resource = Array.isArray(row.resources) ? row.resources[0] : row.resources;
    if (resource) resources.push(mapRow(resource));
  }
  return resources;
}

// Everything the map needs: the caller's library plus what is linked in this project.
export async function getMapResources(
  projectId: number,
  ownerId: string | null,
  supabase: SupabaseClient,
): Promise<ProjectResource[]> {
  const [owned, linked] = await Promise.all([
    ownerId ? getOwnedResources(ownerId, supabase) : Promise.resolve([]),
    getLinkedProjectResources(projectId, supabase),
  ]);

  const byId = new Map<number, ProjectResource>();
  for (const resource of [...owned, ...linked]) byId.set(resource.id, resource);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export async function createLinkResource(
  input: { title: string; url: string; description?: string },
  supabase: SupabaseClient,
): Promise<ProjectResource> {
  const title = normalizeResourceTitle(input.title);
  const url = normalizeResourceUrl(input.url);
  if (!title) throw new Error("Resource title is required.");
  if (!url) throw new Error("Resource URL must be http or https.");
  const description =
    typeof input.description === "string" ? input.description.trim() : "";

  const { data, error } = await supabase
    .from("resources")
    .insert({
      kind: "link",
      title,
      url,
      description,
    })
    .select(resourceColumns)
    .single();

  if (error) throw new Error(error.message);
  return mapRow(data as ResourceRow);
}

export async function updateLinkResource(
  id: number,
  input: { title: string; url: string; description?: string },
  supabase: SupabaseClient,
): Promise<void> {
  if (!Number.isInteger(id)) throw new Error("Invalid resource.");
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
    .eq("id", id);

  if (error) throw new Error(error.message);
}

export async function deleteResource(id: number, supabase: SupabaseClient): Promise<void> {
  if (!Number.isInteger(id)) throw new Error("Invalid resource.");
  const { error } = await supabase.from("resources").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

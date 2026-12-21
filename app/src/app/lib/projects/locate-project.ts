"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/app/lib/auth/user-account";
import { geocodeAddress, type GeocodeMatch } from "@/app/lib/map/geocode-address";
import { updateMapCamera } from "@/app/lib/maps/maps";
import {
  canEditProject,
  getProject,
  getProjectRole,
  projectTitle,
} from "@/app/lib/projects/projects";
import { createClient } from "@/app/lib/supabase/server";

export type LocateProjectResult =
  | { ok: true; match: GeocodeMatch; title: string }
  | { ok: false; error: string };

/** Saves the address, names an untitled project, and stores the map center. */
export async function locateProject(
  projectId: number,
  address: string,
): Promise<LocateProjectResult> {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    return { ok: false, error: "Could not find that address." };
  }

  const singleLine = address.trim();
  if (!singleLine) {
    return { ok: false, error: "Enter an address." };
  }

  const supabase = await createClient();
  const userId = await getCurrentUserId(supabase);
  const role = userId ? await getProjectRole(projectId, userId, supabase) : null;
  if (!role || !canEditProject(role)) {
    return { ok: false, error: "You do not have permission to edit this project." };
  }

  let match: GeocodeMatch | null;
  try {
    match = await geocodeAddress(singleLine);
  } catch (caught) {
    return {
      ok: false,
      error: caught instanceof Error ? caught.message : "Could not find that address.",
    };
  }

  if (!match) {
    return { ok: false, error: "Could not find that address." };
  }

  const project = await getProject(projectId, supabase);
  if (!project) {
    return { ok: false, error: "Could not find that address." };
  }

  const nextTitle =
    !project.title || project.title === "Untitled"
      ? projectTitle({
          address: singleLine,
          name: project.contactName ?? "",
          phone: project.phone ?? "",
          email: project.email ?? "",
          company: project.company ?? "",
        })
      : project.title;

  const { error: projectError } = await supabase
    .from("projects")
    .update({
      address: singleLine,
      Title: nextTitle,
      edited_at: new Date().toISOString(),
    })
    .eq("id", projectId);

  if (projectError) {
    return { ok: false, error: "Could not save that address." };
  }

  try {
    await updateMapCamera(
      projectId,
      { x: match.x, y: match.y, zoom: project.mapZoom },
      supabase,
    );
  } catch {
    return { ok: false, error: "Could not save that address." };
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`, "layout");
  return { ok: true, match, title: nextTitle };
}

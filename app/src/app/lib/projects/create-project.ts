"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createProject, type NewProjectInput } from "@/app/lib/projects/projects";
import { createClient } from "@/app/lib/supabase/server";

const emptyProject: NewProjectInput = {
  address: "",
  name: "",
  phone: "",
  email: "",
  company: "",
};

/** Creates an untitled project and opens its map for address lookup. */
export async function createAndOpenProject(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const authId = data?.claims.sub;
  if (error || typeof authId !== "string") {
    return "Not signed in.";
  }

  let project;
  try {
    project = await createProject(authId, emptyProject, supabase);
  } catch (caught) {
    return caught instanceof Error ? caught.message : "Could not create the project.";
  }

  revalidatePath("/projects");
  redirect(`/projects/${project.id}/map?locate=1`);
}

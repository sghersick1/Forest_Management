"use server";

import { getCurrentUserId } from "@/app/lib/auth/user-account";
import { createClient } from "@/app/lib/supabase/server";
import { renameProjectTitle } from "@/app/lib/projects/rename-project";
import { canEditProject, getProjectRole } from "@/app/lib/projects/projects";

export type ProjectOverviewFieldKey = "title" | "address" | "contact_name" | "phone" | "email" | "company";

const columns: Record<ProjectOverviewFieldKey, string> = {
  title: "Title",
  address: "address",
  contact_name: "contact_name",
  phone: "phone",
  email: "email",
  company: "company",
};

export async function updateProjectOverviewField(
  projectId: number,
  field: ProjectOverviewFieldKey,
  value: string,
): Promise<void> {
  if (!Number.isInteger(projectId) || projectId <= 0 || !(field in columns)) {
    throw new Error("Invalid project overview field.");
  }
  if (typeof value !== "string" || value.length > 500) {
    throw new Error("Project overview values must be 500 characters or fewer.");
  }
  // The title has one write path, shared with the project menu, so both revalidate and validate alike.
  if (field === "title") {
    const message = await renameProjectTitle(projectId, value);
    if (message) throw new Error(message);
    return;
  }
  const supabase = await createClient();
  const userId = await getCurrentUserId(supabase);
  const role = userId ? await getProjectRole(projectId, userId, supabase) : null;
  if (!role || !canEditProject(role)) {
    throw new Error("You do not have permission to edit this project.");
  }
  const { error } = await supabase
    .from("projects")
    .update({
      [columns[field]]: value.trim() || null,
      edited_at: new Date().toISOString(),
    })
    .eq("id", projectId);
  if (error) throw new Error(error.message);
}

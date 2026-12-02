/*
 * Clears action_resources for the e2e project so serial tests start clean.
 * Prefers SUPABASE_SERVICE_ROLE_KEY; falls back to the local Supabase demo key.
 */

import { createClient } from "@supabase/supabase-js";

const localDemoServiceRole =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU";

export async function clearProjectActionResources(projectId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? localDemoServiceRole;

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await supabase.from("action_resources").delete().eq("project_id", Number(projectId));
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { createClient } from "@/app/lib/supabase/server";

export type Account = {
  email: string;
  name: string;
  roles: string[];
};

export type SessionAccount = {
  userId: string;
  account: Account;
};

// Reads the signed-in user once from the token claims. One call gives the id and the account.
export async function getSessionAccount(supabase: SupabaseClient): Promise<SessionAccount | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || typeof data?.claims.sub !== "string") return null;

  const { claims } = data;
  const email = typeof claims.email === "string" ? claims.email : "";
  const name = displayName(claims.user_metadata, email);
  const metadata = claims.app_metadata;
  const rawRoles =
    metadata && typeof metadata === "object" && "roles" in metadata
      ? metadata.roles
      : [];
  const roles = Array.isArray(rawRoles)
    ? rawRoles.filter((role): role is string => typeof role === "string")
    : [];

  return { userId: claims.sub, account: { email, name, roles } };
}

export async function getCurrentUserId(supabase: SupabaseClient): Promise<string | null> {
  return (await getSessionAccount(supabase))?.userId ?? null;
}

export async function getAccount(): Promise<Account | null> {
  await connection();
  const supabase = await createClient();
  return (await getSessionAccount(supabase))?.account ?? null;
}

function displayName(metadata: unknown, email: string) {
  if (metadata && typeof metadata === "object") {
    const record = metadata as Record<string, unknown>;
    const candidate = record.full_name ?? record.name;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }

  return email;
}

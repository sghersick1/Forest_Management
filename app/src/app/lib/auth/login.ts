"use server";

import { redirect } from "next/navigation";
import { safeProjectNext } from "@/app/lib/auth/project-path";
import { createClient } from "@/app/lib/supabase/server";

export type SignInState = {
  error: string | null;
};

export async function signIn(
  _state: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: error.message };
  }

  redirect(safeProjectNext(String(formData.get("next") ?? "")));
}

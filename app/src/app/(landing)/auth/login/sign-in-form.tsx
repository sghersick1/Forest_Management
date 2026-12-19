"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/lib/auth/login";

const initialState: SignInState = { error: null };
const fieldClass =
  "template-title-medium rounded-[6px] border border-border-map bg-surface-canvas px-4 py-4 text-text-primary outline-none";

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="template-body-small flex flex-col gap-2 text-text-tertiary">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className={fieldClass}
        />
      </label>
      <label className="template-body-small flex flex-col gap-2 text-text-tertiary">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </label>
      {state.error ? (
        <p className="template-body-small text-text-primary">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="template-title-medium mt-4 rounded-[6px] bg-text-primary px-4 py-4 text-surface-canvas disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

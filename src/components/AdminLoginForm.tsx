"use client";

import { useActionState } from "react";
import { login, type LoginState } from "@/app/admin/actions";

const initial: LoginState = { error: null };

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(login, initial);
  return (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <label htmlFor="password" className="mb-2 block text-label-small font-dm-sans uppercase tracking-[0.2em] text-[#435245]">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          autoFocus
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? "login-error" : undefined}
          className="w-full rounded-none border border-burgundy/30 bg-white px-4 py-3 text-label-big font-dm-sans text-burgundy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy"
        />
      </div>
      {state.error && (
        <p id="login-error" role="alert" className="text-body-extra-small font-dm-sans text-burgundy">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-[#435245] px-10 py-4 text-label-medium font-dm-sans text-white transition-colors hover:bg-burgundy disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#435245]"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

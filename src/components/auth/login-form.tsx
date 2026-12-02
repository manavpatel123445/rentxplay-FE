"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { logIn, type AuthFormState } from "@/lib/auth/actions";
import { useAuthPreview } from "./auth-preview";
import { SubmitButton } from "./submit-button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { FormError, PasswordToggle, TextField } from "./text-field";

/** S04 log in. Errors come back from the server action; the first wrong field gets focus. */
/**
 * `linkEmail`: Google sign-in found an existing account with this email that must log in with its
 * password before Google can be connected (LINK_REQUIRES_PASSWORD), so say so and fill it in.
 */
export function LoginForm({ next, linkEmail }: { next: string; linkEmail?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(logIn, {});
  const [showPassword, setShowPassword] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const preview = useAuthPreview();
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
      <input type="hidden" name="next" value={next} />
      {linkEmail && (
        <p role="status" className="rounded-card border border-rule bg-card px-4 py-3 text-sm">
          There&apos;s already an account with this email. Log in with your password, then connect Google from your account
          page.
        </p>
      )}
      <TextField
        id="email"
        name="email"
        onChange={(event) => preview.update({ email: event.target.value })}
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        placeholder="name@example.com"
        defaultValue={state.values?.email ?? linkEmail}
        error={state.errors?.email}
        required
      />
      <TextField
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        label="Password"
        autoComplete="current-password"
        error={state.errors?.password}
        trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
        required
      />
      <FormError message={offlineError ?? state.formError} />
      <SubmitButton pending={pending} slowLabel="Still working, one moment…" pendingLabel="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}

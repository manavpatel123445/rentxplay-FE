"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { signUp, type AuthFormState } from "@/lib/auth/actions";
import { useAuthPreview } from "./auth-preview";
import { PasswordRules } from "./password-rules";
import { SubmitButton } from "./submit-button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { FormError, PasswordToggle, TextField } from "./text-field";

/**
 * S04 sign up: just email and password, with live password rules. Name and mobile come later.
 * Sending it emails a link; the account is made when the link is opened (/finish-signup). The
 * answer is the same for every email, so it never says who already has an account.
 */
export function SignupForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUp, {});
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const preview = useAuthPreview();
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    if (state.sent) sentRef.current?.focus();
    else formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.sent) {
    return (
      <div ref={sentRef} tabIndex={-1} role="status" className="mt-8 rounded-card border border-rule bg-card p-5 focus-visible:outline-none!">
        <h2 className="font-bold">Check your inbox</h2>
        <p className="mt-2 text-ink-soft">
          We&apos;ve sent an email to <span className="font-semibold break-all text-ink">{state.values?.email}</span>. Open the
          link in it and enter your password to finish signing up.
        </p>
        <p className="mt-2 text-sm text-ink-soft">The link works for 24 hours. Not there? Check your spam folder.</p>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
      <TextField
        id="email"
        name="email"
        onChange={(event) => preview.update({ email: event.target.value })}
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        placeholder="name@example.com"
        defaultValue={state.values?.email}
        error={state.errors?.email}
        required
      />
      <TextField
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        label="Password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={state.errors?.password}
        trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
        hint={<PasswordRules password={password} />}
        required
      />
      <FormError message={offlineError ?? state.formError} />
      <SubmitButton pending={pending} slowLabel="Still working, one moment…" pendingLabel="Sending your link…">
        Create account
      </SubmitButton>
    </form>
  );
}

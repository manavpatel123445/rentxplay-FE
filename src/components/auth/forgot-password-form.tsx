"use client";

import { useActionState, useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { requestPasswordReset, type ForgotState } from "@/lib/auth/email-link-actions";
import { SubmitButton } from "./submit-button";
import { FormError, TextField } from "./text-field";

/** The one answer after sending, whether or not the email has an account. */
export const RESET_SENT = "If an account exists for that email, we've sent a reset link. Check your inbox.";

/** Asks for a reset link. Once sent, it says the same thing for every email, so it never tells who has an account. */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, {});
  const { offlineError, guard } = useOfflineGuard();
  const sentRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.sent) sentRef.current?.focus();
    else formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.sent) {
    return (
      <div ref={sentRef} tabIndex={-1} role="status" className="mt-8 rounded-card border border-rule bg-card p-5 focus-visible:outline-none!">
        <h2 className="font-bold">Check your inbox</h2>
        <p className="mt-2 text-ink-soft">{RESET_SENT}</p>
        <p className="mt-2 text-sm text-ink-soft">The link works for 30 minutes. Not there? Check your spam folder.</p>
        <ButtonLink href="/login" variant="secondary" className="mt-5">
          Back to log in
        </ButtonLink>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
      <TextField
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        placeholder="name@example.com"
        defaultValue={state.email}
        error={state.error}
        required
      />
      <FormError message={offlineError ?? state.formError} />
      <SubmitButton pending={pending} pendingLabel="Sending…" slowLabel="Still working, one moment…">
        Send reset link
      </SubmitButton>
    </form>
  );
}

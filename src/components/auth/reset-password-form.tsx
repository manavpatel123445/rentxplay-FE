"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { resetPassword, type ResetState } from "@/lib/auth/email-link-actions";
import { AuthHeading } from "./auth-heading";
import { LinkProblem, NEWEST_LINK_NOTE } from "./link-problem";
import { PasswordRules, PasswordsMatch } from "./password-rules";
import { SubmitButton } from "./submit-button";
import { FormError, PasswordToggle, TextField } from "./text-field";

/**
 * New password and its repeat, with the sign-up rules. The token from the link goes back in a
 * hidden field. On success the action redirects to /login; a dead link swaps the form for a way to
 * ask for a new one.
 */
export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, {});
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [shown, setShown] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.linkError) {
    return (
      <LinkProblem message={state.linkError} note={NEWEST_LINK_NOTE}>
        <ButtonLink href="/forgot-password">Get a new link</ButtonLink>
      </LinkProblem>
    );
  }

  // One "Show"/"Hide" state for both fields, so they always switch together.
  const toggle = <PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />;
  return (
    <>
      <AuthHeading title="Set a new password" intro="You'll be logged out everywhere, then you can log in with the new one." />
      <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
        <input type="hidden" name="token" value={token} />
        <TextField
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          label="New password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={state.errors?.password}
          trailing={toggle}
          hint={<PasswordRules password={password} />}
          required
        />
        <TextField
          id="confirm"
          name="confirm"
          type={shown ? "text" : "password"}
          label="Type it again"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={state.errors?.confirm}
          trailing={toggle}
          hint={confirm ? <PasswordsMatch password={password} confirm={confirm} /> : undefined}
          required
        />
        <FormError message={offlineError ?? state.formError} />
        <SubmitButton pending={pending} pendingLabel="Changing your password…" slowLabel="Still working, one moment…">
          Change password
        </SubmitButton>
      </form>
    </>
  );
}

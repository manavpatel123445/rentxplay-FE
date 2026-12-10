"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { finishSignup, type FinishSignupState } from "@/lib/auth/email-link-actions";
import { AuthHeading } from "./auth-heading";
import { LinkProblem, NEWEST_LINK_NOTE } from "./link-problem";
import { SubmitButton } from "./submit-button";
import { FormError, PasswordToggle, TextField } from "./text-field";

/**
 * The password chosen at sign-up, typed again with the emailed link: proof that whoever opened the
 * inbox also made the sign-up. On success the action signs in and goes home; a dead link swaps the
 * form for a way to sign up again, or log in if the account was already made.
 */
export function FinishSignupForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FinishSignupState, FormData>(finishSignup, {});
  const [shown, setShown] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.linkError) {
    return (
      <LinkProblem message={state.linkError} note={NEWEST_LINK_NOTE}>
        <ButtonLink href="/signup">Sign up again</ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Log in
        </ButtonLink>
      </LinkProblem>
    );
  }

  return (
    <>
      <AuthHeading title="Finish signing up" intro="Enter the password you chose when you signed up, and you're in." />
      <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
        <input type="hidden" name="token" value={token} />
        <TextField
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          label="Password"
          autoComplete="current-password"
          error={state.error}
          trailing={<PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />}
          required
        />
        <FormError message={offlineError ?? state.formError} />
        <SubmitButton pending={pending} pendingLabel="Finishing…" slowLabel="Still working, one moment…">
          Finish signing up
        </SubmitButton>
      </form>
    </>
  );
}

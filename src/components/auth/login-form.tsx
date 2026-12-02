"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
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
  /**
   * The fields start read-only, so the browser's password manager can't fill them in when the page
   * loads (it skips read-only fields; autocomplete="off" is ignored on login forms). The first key
   * or pointer press anywhere on the page makes them editable, before focus reaches a field, so
   * keyboard and screen-reader users land on an editable field, and phones open the keyboard as usual.
   * Focusing a field by other means (e.g. a screen reader's own navigation) unlocks it too.
   */
  const [editable, setEditable] = useState(false);
  const unlock = () => setEditable(true);
  useEffect(() => {
    if (editable) return;
    const options = { capture: true, once: true } as const;
    document.addEventListener("keydown", unlock, options);
    document.addEventListener("pointerdown", unlock, options);
    return () => {
      document.removeEventListener("keydown", unlock, options);
      document.removeEventListener("pointerdown", unlock, options);
    };
  }, [editable]);
  const formRef = useRef<HTMLFormElement>(null);
  const preview = useAuthPreview();
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={guard}
      onFocusCapture={unlock}
      noValidate
      className="mt-8 space-y-5"
    >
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
        readOnly={!editable}
        error={state.errors?.email}
        required
      />
      <TextField
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        label="Password"
        autoComplete="current-password"
        readOnly={!editable}
        error={state.errors?.password}
        trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
        required
      />
      <p className="-mt-2 text-right">
        <ButtonLink href="/forgot-password" variant="link">
          Forgot password?
        </ButtonLink>
      </p>
      <FormError message={offlineError ?? state.formError} />
      <SubmitButton pending={pending} slowLabel="Still working, one moment…" pendingLabel="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}

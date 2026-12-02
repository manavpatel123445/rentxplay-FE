"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { signUp, type AuthFormState } from "@/lib/auth/actions";
import { useAuthPreview } from "./auth-preview";
import { PasswordRules } from "./password-rules";
import { SubmitButton } from "./submit-button";
import { useOfflineGuard } from "@/components/ui/use-offline-guard";
import { FormError, PasswordToggle, TextField } from "./text-field";

/** S04 sign up: just email and password, with live password rules. Name and mobile come later. */
export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUp, {});
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const preview = useAuthPreview();
  const { offlineError, guard } = useOfflineGuard();

  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  return (
    <form ref={formRef} action={action} onSubmit={guard} noValidate className="mt-8 space-y-5">
      <input type="hidden" name="next" value={next} />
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
      <SubmitButton pending={pending} slowLabel="Still working, one moment…" pendingLabel="Creating your account…">
        Create account
      </SubmitButton>
    </form>
  );
}

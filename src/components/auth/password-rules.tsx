import { CheckIcon } from "@/components/ui/icons";
import { PASSWORD_MIN } from "@/lib/auth/validate";
import { cn } from "@/lib/cn";

/** One live check under a password field: an empty muted circle until it's met, then a green tick. */
export function RuleCheck({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className={cn("flex items-center gap-1.5 transition-colors", ok && "text-ok-ink")}>
      <span
        className={cn(
          "grid size-4 place-items-center rounded-full border transition-colors",
          ok ? "border-ok bg-ok text-card" : "border-rule",
        )}
      >
        {ok && <CheckIcon className="size-3" strokeWidth={3} />}
      </span>
      {text}
      <span className="sr-only">{ok ? ", done" : ", not yet"}</span>
    </li>
  );
}

/** The sign-up password rules, ticked off live as the person types (sign up, reset password). */
export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Password rules">
      <RuleCheck ok={password.length >= PASSWORD_MIN} text={`${PASSWORD_MIN} or more characters`} />
      <RuleCheck ok={/[a-z]/i.test(password) && /\d/.test(password)} text="A letter and a number" />
    </ul>
  );
}

/** Under "Type it again": ticks once both fields hold the same, non-empty password. */
export function PasswordsMatch({ password, confirm }: { password: string; confirm: string }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Password check">
      <RuleCheck ok={password !== "" && confirm === password} text="Passwords match" />
    </ul>
  );
}

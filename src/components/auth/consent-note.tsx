import Link from "next/link";

/** Under the sign-in buttons on /login and /signup: what continuing agrees to. */
export function ConsentNote() {
  return (
    <p className="mt-6 text-xs text-ink-soft">
      By continuing, you agree to GearLoop&apos;s{" "}
      <Link href="/terms" className="font-semibold text-action underline-offset-2 hover:underline">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="font-semibold text-action underline-offset-2 hover:underline">
        Privacy Policy
      </Link>
      .
    </p>
  );
}

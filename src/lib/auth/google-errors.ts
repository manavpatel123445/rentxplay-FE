/**
 * Why "Continue with Google" didn't finish. The callback redirects to /login?error=<key> (or
 * /account?error=<key> when connecting), and the page shows the message. Only these keys are ever
 * read from the URL: never Google's code, a token or an email.
 */
export const GOOGLE_ERRORS = {
  google_again: "Google sign-in didn't work. Try again.",
  google_unverified: "Google hasn't verified this email. Verify it with Google first.",
  google_link: "There's already an account with this email. Log in with your password, then connect Google from your account page.",
  google_mismatch: "This email is linked to a different Google account. Sign in with that one.",
  google_unavailable: "Google sign-in isn't available right now. Use your email and password.",
  google_deleted: "This account was deleted. Sign up again to keep renting.",
  google_blocked: "This account is blocked. Contact support to find out why.",
  google_busy: "We couldn't reach GearLoop just now. Wait a moment, then try Google again.",
  rate_limited: "Too many tries just now. Wait a few minutes, then try Google again.",
  // Connecting Google on the account page.
  google_in_use: "That Google account is already used by another GearLoop account.",
  google_already: "A different Google account is already connected to your account.",
  // Shown with the account's own email, which the page knows: "Use the Google account for <email>."
  google_email_mismatch: "Use the Google account for your GearLoop email.",
  session_ended: "Your session ended. Log in again, then connect Google.",
} as const;

export type GoogleErrorKey = keyof typeof GOOGLE_ERRORS;

export const isGoogleErrorKey = (value: unknown): value is GoogleErrorKey =>
  typeof value === "string" && Object.hasOwn(GOOGLE_ERRORS, value);

/** The message for a ?error= value, or null for anything else (unknown keys are ignored). */
export function googleErrorMessage(value: unknown, email?: string): string | null {
  if (!isGoogleErrorKey(value)) return null;
  if (value === "google_email_mismatch" && email) return `Use the Google account for ${email}.`;
  return GOOGLE_ERRORS[value];
}

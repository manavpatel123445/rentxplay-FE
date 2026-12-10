/** One-time notices shown after a redirect (set as a short-lived cookie by a Server Action). */
export const NOTICES = {
  "password-removed": "Your account now signs in with Google. Your old password no longer works.",
  "google-connected": "Google connected. Next time you can sign in with Google.",
  "password-changed": "Password changed. Log in with your new password.",
  "signed-up": "You're signed up. Welcome to GearLoop.",
} as const;

export type NoticeKey = keyof typeof NOTICES;

export const isNoticeKey = (value: unknown): value is NoticeKey => typeof value === "string" && Object.hasOwn(NOTICES, value);

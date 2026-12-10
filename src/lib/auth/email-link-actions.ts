"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, api, authedApi, isApiError } from "@/lib/api/client";
import { NOTICE_COOKIE, cookieOptions } from "./cookies";
import { commonMessage, parseSession } from "./responses";
import { endSession, startSession } from "./session";
import { checkEmail, isLinkToken, normaliseEmail, validateNewPassword } from "./validate";

/**
 * Finishing a sign-up, forgot password, reset password and email verification (PRD FR-01). Like the other auth calls,
 * these run on this server and call the API with WEB_PROXY_SECRET; the browser never calls the API.
 * Link tokens are never logged.
 */

/** The API's own wording for the errors this flow expects; our wording for outages and the unexpected. */
function messageOf(error: unknown): string {
  if (!(error instanceof ApiError)) return commonMessage(error);
  if ((error.status >= 400 && error.status < 500 && !error.code.startsWith("HTTP_")) || error.code === "EMAIL_UNAVAILABLE") {
    return error.message;
  }
  return commonMessage(error);
}

/** INVALID_LINK, or a token the API's validation refused: the link itself is the problem. */
function linkErrorOf(error: unknown): string | null {
  if (isApiError(error, "INVALID_LINK")) return error.message;
  if (isApiError(error, "VALIDATION_FAILED") && error.fields?.token) return error.fields.token;
  return null;
}

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

/* ---------------------------------------------------------------------------------------------- */

export type ForgotState = { sent?: boolean; error?: string; formError?: string; email?: string };

/** POST /auth/password/forgot. Success is the same whether or not the email has an account. */
export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = normaliseEmail(text(formData, "email"));
  const invalid = checkEmail(email);
  if (invalid) return { error: invalid, email };
  try {
    await api("/auth/password/forgot", { body: { email } });
  } catch (error) {
    if (isApiError(error, "VALIDATION_FAILED") && error.fields?.email) return { error: error.fields.email, email };
    return { formError: messageOf(error), email };
  }
  return { sent: true };
}

/* ---------------------------------------------------------------------------------------------- */

export type ResetState = {
  errors?: { password?: string; confirm?: string };
  formError?: string;
  /** The link has expired, was used, or is incomplete: the form can't work, ask for a new link. */
  linkError?: string;
};

/**
 * POST /auth/password/reset. The API ends every session of the account, so this browser's session
 * cookies go too; then log in with the new password.
 */
export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const token = formData.get("token");
  if (!isLinkToken(token)) return { linkError: "This link is incomplete. Open it again from the email." };
  const password = text(formData, "password");
  const errors = validateNewPassword({ password, confirm: text(formData, "confirm") });
  if (errors.password || errors.confirm) return { errors };

  try {
    await api("/auth/password/reset", { body: { token, password } });
  } catch (error) {
    // The reset page words an expired or used link its own way (and adds a line about newest links).
    if (isApiError(error, "INVALID_LINK")) return { linkError: "This link has expired or was already used." };
    const linkError = linkErrorOf(error);
    if (linkError) return { linkError };
    if (isApiError(error, "VALIDATION_FAILED") && error.fields?.password) return { errors: { password: error.fields.password } };
    return { formError: messageOf(error) };
  }

  await endSession();
  (await cookies()).set(NOTICE_COOKIE, "password-changed", cookieOptions(5 * 60));
  redirect("/login");
}

/* ---------------------------------------------------------------------------------------------- */

export type FinishSignupState = {
  error?: string;
  formError?: string;
  /** The link has expired, was used or replaced, or is incomplete: sign up again (or log in). */
  linkError?: string;
};

/**
 * POST /auth/signup/confirm: the "finish signing up" link plus the password chosen at sign-up. The
 * API makes the account (its email already verified) and answers with a session, like log-in.
 */
export async function finishSignup(_prev: FinishSignupState, formData: FormData): Promise<FinishSignupState> {
  const token = formData.get("token");
  if (!isLinkToken(token)) return { linkError: "This link is incomplete. Open it again from the email." };
  const password = text(formData, "password");
  if (!password) return { error: "Enter the password you chose." };

  try {
    const session = parseSession(await api("/auth/signup/confirm", { body: { token, password, client: "mobile" } }));
    await startSession(session.tokens, "password");
  } catch (error) {
    if (isApiError(error, "INVALID_LINK")) return { linkError: "This link has expired or was already used." };
    const linkError = linkErrorOf(error);
    if (linkError) return { linkError };
    if (isApiError(error) && (error.code === "INVALID_CREDENTIALS" || error.code === "VALIDATION_FAILED") && error.fields?.password) {
      return { error: error.fields.password };
    }
    return { formError: messageOf(error) };
  }

  (await cookies()).set(NOTICE_COOKIE, "signed-up", cookieOptions(5 * 60));
  redirect("/");
}

/* ---------------------------------------------------------------------------------------------- */

export type VerifyResult =
  | { status: "verified"; email: string }
  | { status: "invalid"; message: string }
  | { status: "error"; message: string };

/** POST /auth/email/verify, once, from the /verify-email page. Works logged in or out. */
export async function verifyEmailLink(token: unknown): Promise<VerifyResult> {
  if (!isLinkToken(token)) return { status: "invalid", message: "This link is incomplete. Open it again from the email." };
  try {
    const data = await api("/auth/email/verify", { body: { token } });
    const email = data && typeof data === "object" && "email" in data && typeof data.email === "string" ? data.email : "";
    return { status: "verified", email };
  } catch (error) {
    const linkError = linkErrorOf(error);
    if (linkError) return { status: "invalid", message: linkError };
    return { status: "error", message: messageOf(error) };
  }
}

export type ResendState = { sent?: boolean; error?: string; alreadyVerified?: boolean };

/** POST /me/email/verification: a new link to the logged-in user's email (the old one stops working). */
export async function resendVerificationEmail(): Promise<ResendState> {
  try {
    await authedApi("/me/email/verification", { method: "POST" });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) return { error: "Log in again, then ask for a new link." };
    if (isApiError(error, "EMAIL_ALREADY_VERIFIED")) return { error: error.message, alreadyVerified: true };
    return { error: messageOf(error) };
  }
  return { sent: true };
}

"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, isApiError, type ApiError } from "@/lib/api/client";
import { NOTICE_COOKIE, readTokens } from "./cookies";
import { commonMessage, parseSession } from "./responses";
import { endSession, startSession } from "./session";
import {
  normaliseEmail,
  safeNext,
  validateLogin,
  validateSignup,
  type AuthField,
  type FieldErrors,
} from "./validate";

/** What a form gets back when it can't go through. Passwords are never sent back. */
export type AuthFormState = {
  errors?: FieldErrors;
  /** Sign-up only: the API took it and emailed the address (the same answer for every email). */
  sent?: boolean;
  /** Not about one field: the request itself failed. */
  formError?: string;
  values?: { email?: string };
};

const GOOGLE_HINT = "Signed up with Google? Use Continue with Google. Just signed up? Open the link we emailed you first.";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** The API's field messages for the fields this form has (validate.ts uses the same wording). */
function fieldErrors(error: ApiError): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of ["email", "password"] satisfies AuthField[]) {
    const message = error.fields?.[field];
    if (message) errors[field] = message;
  }
  return errors;
}

export async function logIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = normaliseEmail(text(formData, "email"));
  const password = text(formData, "password");
  const errors = validateLogin({ email, password });
  if (Object.keys(errors).length) return { errors, values: { email } };

  try {
    const session = parseSession(await api("/auth/login", { body: { email, password, client: "mobile" } }));
    await startSession(session.tokens, "password");
    // A notice meant for the login page ("Password changed…") is done once they're in.
    (await cookies()).delete(NOTICE_COOKIE);
  } catch (error) {
    if (isApiError(error, "INVALID_CREDENTIALS")) {
      const noMatch = error.fields?.password ?? "That email and password don't match.";
      return { errors: { password: `${noMatch} ${GOOGLE_HINT}` }, values: { email } };
    }
    if (isApiError(error, "VALIDATION_FAILED") && Object.keys(fieldErrors(error)).length) {
      return { errors: fieldErrors(error), values: { email } };
    }
    return { formError: commonMessage(error), values: { email } };
  }
  // Outside the try: redirect() works by throwing.
  redirect(safeNext(formData.get("next")));
}

/**
 * Email-first sign-up: the API answers the same 202 for every email and emails the address. A new
 * address gets a "finish signing up" link (/finish-signup); one that already has an account gets a
 * note saying so. So the form never says whether an email is registered, and no account exists
 * until the link is opened from the inbox. Mobile number + OTP (S05, FR-02) come later.
 */
export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = normaliseEmail(text(formData, "email"));
  const password = text(formData, "password");
  const errors = validateSignup({ email, password });
  if (Object.keys(errors).length) return { errors, values: { email } };

  try {
    await api("/auth/signup", { body: { email, password } });
  } catch (error) {
    if (isApiError(error, "VALIDATION_FAILED") && Object.keys(fieldErrors(error)).length) {
      return { errors: fieldErrors(error), values: { email } };
    }
    return { formError: commonMessage(error), values: { email } };
  }
  return { sent: true, values: { email } };
}

/** Ends the session at the API too (so its refresh token stops working), then here. */
export async function logOut() {
  const { refreshToken } = readTokens(await cookies());
  if (refreshToken) {
    try {
      await api("/auth/logout", { body: { refreshToken } });
    } catch (error) {
      // Still log out here; the refresh token expires on its own.
      console.error("logOut: POST /auth/logout failed", error);
    }
  }
  await endSession();
  redirect("/");
}

/** Forgets the one-time notice once it has been shown. */
export async function dismissNotice() {
  const jar = await cookies();
  if (jar.has(NOTICE_COOKIE)) jar.delete(NOTICE_COOKIE);
}

import "server-only";
import { cookies } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { ApiError, api, authedApi, isApiError } from "@/lib/api/client";
import { safeNext } from "./validate";
import {
  LINK_EMAIL_COOKIE,
  METHOD_COOKIE,
  clearSessionCookies,
  readTokens,
  writeMethod,
  writeTokens,
  type SignInMethod,
  type Tokens,
} from "./cookies";

/**
 * Who is logged in, from the RentXPlay API (PRD FR-01). The session is two httpOnly cookies on the
 * web domain: a 15-minute access token and a 30-day rotating refresh token (see ./cookies.ts).
 * The browser never sees either; this server sends the access token to the API.
 *
 * Refreshing happens in src/proxy.ts before a page renders (cookies can't be written while it
 * renders), and in Server Actions through `authedApi()`.
 */

export type UserRole = "user" | "admin";

export type SessionUser = {
  id: string;
  /** The person's name, or a friendly stand-in from their email until they add one. */
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  /** A Google account is connected. Only when the API says so (`googleConnected`); undefined otherwise. */
  googleConnected?: boolean;
  /** How this browser signed in, when known. */
  signedInWith?: SignInMethod;
};

/** "priya.k@example.com" -> "Priya". Shown until people add their real name in their profile. */
function nameFromEmail(email: string) {
  const first = email.split("@")[0]?.split(/[._+-]/)[0] ?? "";
  return first ? first[0].toUpperCase() + first.slice(1) : "Renter";
}

/** The API's user (signup, login, google, GET /me): { id, email, name, phone, phoneVerified, emailVerified }. */
export function parseUser(data: unknown): Omit<SessionUser, "signedInWith"> {
  if (
    data &&
    typeof data === "object" &&
    "id" in data &&
    "email" in data &&
    typeof data.id === "string" &&
    typeof data.email === "string"
  ) {
    const name = "name" in data && typeof data.name === "string" && data.name.trim() ? data.name.trim() : nameFromEmail(data.email);
    const phone = "phone" in data && typeof data.phone === "string" && data.phone ? data.phone : undefined;
    return {
      id: data.id,
      name: name.slice(0, 60),
      email: data.email.slice(0, 254),
      role: "role" in data && data.role === "admin" ? "admin" : "user",
      phone,
      emailVerified: "emailVerified" in data && data.emailVerified === true,
      phoneVerified: "phoneVerified" in data && data.phoneVerified === true,
      googleConnected: "googleConnected" in data && typeof data.googleConnected === "boolean" ? data.googleConnected : undefined,
    };
  }
  throw new ApiError(502, "BAD_RESPONSE", "Something went wrong. Wait a moment, then try again.");
}

/**
 * Who is logged in: "in" with the user, "out", or "unknown" when the API couldn't be asked (down,
 * busy, 5xx). One GET /me per request however many components ask (React cache). Read it only
 * inside <Suspense>: it reads cookies. Never throws; on "unknown" the cookies are kept for next time.
 * Pages that send logged-out visitors to /login should show an error on "unknown" instead.
 */
export type SessionState = { status: "in"; user: SessionUser } | { status: "out" } | { status: "unknown" };

export const getSessionState = cache(async (): Promise<SessionState> => {
  // Outside the try: while prerendering, cookies() never settles, and that must not be caught.
  const jar = await cookies();
  const { accessToken, refreshToken } = readTokens(jar);
  if (!accessToken && !refreshToken) return { status: "out" };
  try {
    const user = parseUser(await authedApi("/me", { busyRetries: 0 }, { refresh: "reuse" }));
    const method = jar.get(METHOD_COOKIE)?.value;
    return { status: "in", user: { ...user, signedInWith: method === "google" || method === "password" ? method : undefined } };
  } catch (error) {
    unstable_rethrow(error);
    if (isApiError(error, "UNAUTHENTICATED") || isApiError(error, "TOKEN_EXPIRED") || isApiError(error, "ACCOUNT_BLOCKED")) {
      return { status: "out" };
    }
    // Includes SESSION_NOT_RENEWED: only a refresh cookie, which the proxy couldn't use just now.
    console.error("getSession: GET /me failed", error);
    return { status: "unknown" };
  }
});

/** The logged-in user, or null (also when the API couldn't be asked; see getSessionState). */
export async function getSession(): Promise<SessionUser | null> {
  const state = await getSessionState();
  return state.status === "in" ? state.user : null;
}

/** Server-side guard for pages/actions that require an active session. */
export async function requireSession(nextPath: string): Promise<SessionUser> {
  const state = await getSessionState();
  if (state.status === "out") redirect(`/login?next=${encodeURIComponent(safeNext(nextPath))}`);
  if (state.status === "unknown") {
    throw new ApiError(503, "SESSION_UNAVAILABLE", "We couldn't verify your session just now. Try again in a moment.");
  }
  return state.user;
}

/** Server-side guard for admin routes/actions. Redirects non-admins away; backend still enforces admin role. */
export async function requireAdminSession(nextPath = "/admin"): Promise<SessionUser> {
  const user = await requireSession(nextPath);
  if (user.role !== "admin") redirect("/");
  return user;
}

/**
 * Server Actions and Route Handlers only: cookies can't be set while a page renders. A session
 * already in this browser (e.g. another tab logged in meanwhile) is ended at the API first, so its
 * refresh token doesn't stay valid with no cookie holding it.
 */
export async function startSession(tokens: Tokens, method: SignInMethod) {
  const jar = await cookies();
  const previous = readTokens(jar).refreshToken;
  if (previous && previous !== tokens.refreshToken) {
    try {
      await api("/auth/logout", { body: { refreshToken: previous } });
    } catch (error) {
      console.error("startSession: ending the previous session failed", error);
    }
  }
  writeTokens(jar, tokens);
  writeMethod(jar, method);
  jar.delete(LINK_EMAIL_COOKIE);
}

export async function endSession() {
  clearSessionCookies(await cookies());
}

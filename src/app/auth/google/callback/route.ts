import { cookies } from "next/headers";
import { ApiError, api, authedApi } from "@/lib/api/client";
import { GOOGLE_OFF_COOKIE, LINK_EMAIL_COOKIE, NOTICE_COOKIE, cookieOptions, readTokens, writeMethod } from "@/lib/auth/cookies";
import type { GoogleErrorKey } from "@/lib/auth/google-errors";
import {
  GOOGLE_REDIRECT_URI,
  flowCookieName,
  loginPath,
  readFlow,
  redirect,
  sameState,
  withError,
  type GoogleFlow,
} from "@/lib/auth/google-flow";
import { parseSession } from "@/lib/auth/responses";
import { parseUser, startSession } from "@/lib/auth/session";

/**
 * GET /auth/google/callback?code=…&state=…: where Google sends the browser back. Checks the state
 * against the cookie /auth/google/start set (once: the cookie is deleted first), then gives the code
 * to the API with the PKCE verifier, the redirect URI and the nonce:
 * - signing in: POST /auth/google/code, then the session cookies, then on to `next`;
 * - connecting (mode=connect): POST /me/google/code as the logged-in user, then back to /account.
 * Anything else ends on /login (or /account) with ?error=<key>. The code never leaves this server.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * How long the button stays hidden after the API says Google sign-in is unavailable. Short: the API
 * also says so when Google timed out once or its client settings are wrong while being fixed.
 */
const GOOGLE_OFF_S = 5 * 60;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const jar = await cookies();
  // Each round trip has its own cookie, named after the state Google echoes back (two tabs don't clash).
  const cookieName = flowCookieName(params.get("state"));
  const flow = cookieName ? readFlow(jar.get(cookieName)?.value) : null;
  // One use, whatever happens next.
  if (cookieName) jar.delete({ name: cookieName, path: "/auth/google" });

  // Without the round trip (expired after 10 minutes, or never ours), a logged-in browser was most
  // likely connecting: /login would just send it on and drop the message, so go to /account.
  const tokens = readTokens(jar);
  const loggedIn = Boolean(tokens.accessToken || tokens.refreshToken);
  const back = flow ? (flow.mode === "connect" ? "/account" : loginPath(flow.next)) : loggedIn ? "/account" : "/login";
  const googleError = params.get("error");
  // Cancelled at Google's account chooser: back where they were, no error.
  if (googleError === "access_denied") return redirect(back);
  // No round trip of ours, an expired one, or a state that doesn't match: possibly forged. Start again.
  if (!flow || !sameState(flow.state, params.get("state"))) return redirect(withError(back, "google_again"));

  const code = params.get("code");
  if (googleError || !code || code.length > 2048) return redirect(withError(back, "google_again"));
  const exchange = { code, codeVerifier: flow.verifier, redirectUri: GOOGLE_REDIRECT_URI, nonce: flow.nonce };

  try {
    if (flow.mode === "connect") {
      parseUser(await authedApi("/me/google/code", { body: exchange }));
      // From now on this browser shows "Signed in with Google", and the page says Google is connected.
      writeMethod(jar, "google");
      jar.set(NOTICE_COOKIE, "google-connected", cookieOptions(5 * 60));
      return redirect("/account");
    }
    const session = parseSession(await api("/auth/google/code", { body: { ...exchange, client: "mobile" } }));
    await startSession(session.tokens, "google");
    if (session.passwordRemoved) jar.set(NOTICE_COOKIE, "password-removed", cookieOptions(5 * 60));
    return redirect(flow.next);
  } catch (error) {
    if (!(error instanceof ApiError)) {
      console.error("google callback:", error);
      return redirect(withError(back, "google_busy"));
    }
    const key = errorKey(error, flow);
    if (key === "google_unavailable") jar.set(GOOGLE_OFF_COOKIE, "1", cookieOptions(GOOGLE_OFF_S));
    if (key === "google_link") {
      // The login form fills in the email, if the API says which (never in the URL).
      const email = typeof error.fields?.email === "string" ? error.fields.email.trim().toLowerCase() : "";
      if (email.length <= 254 && EMAIL.test(email)) jar.set(LINK_EMAIL_COOKIE, email, cookieOptions(10 * 60));
    }
    // A connect whose session ended: log in again, then come back to the account page.
    if (key === "session_ended") return redirect(withError(loginPath("/account"), key));
    return redirect(withError(back, key));
  }
}

function errorKey(error: ApiError, flow: GoogleFlow): GoogleErrorKey {
  switch (error.code) {
    case "INVALID_GOOGLE_CODE":
    case "INVALID_GOOGLE_TOKEN":
    case "VALIDATION_FAILED":
      return "google_again";
    case "EMAIL_NOT_VERIFIED":
      return "google_unverified";
    case "LINK_REQUIRES_PASSWORD":
      return "google_link";
    case "GOOGLE_ACCOUNT_MISMATCH":
      return "google_mismatch";
    case "GOOGLE_EMAIL_MISMATCH":
      return "google_email_mismatch";
    case "GOOGLE_ACCOUNT_IN_USE":
      return "google_in_use";
    case "GOOGLE_ALREADY_CONNECTED":
      return "google_already";
    case "GOOGLE_SIGNIN_UNAVAILABLE":
      return "google_unavailable";
    case "RATE_LIMITED":
      return "rate_limited";
    case "ACCOUNT_BLOCKED":
      return "google_blocked";
    case "UNAUTHENTICATED":
    case "TOKEN_EXPIRED":
      if (flow.mode === "connect") return "session_ended";
      // Signing in sends no token, so a 401 is the API refusing us (e.g. a wrong WEB_PROXY_SECRET),
      // unless it says the account was deleted (its only code for that is UNAUTHENTICATED).
      return /deleted/i.test(error.message) ? "google_deleted" : "google_busy";
    default:
      return "google_busy";
  }
}

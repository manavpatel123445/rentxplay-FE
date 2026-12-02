import "server-only";

/**
 * The session cookies on the web domain. All httpOnly (client JavaScript can't read them), Secure in
 * production, SameSite=Lax (not sent on cross-site POSTs). Only this Next.js server reads them, and
 * it forwards the access token to the API as `Authorization: Bearer`.
 */
export const ACCESS_COOKIE = "gl_access";
export const REFRESH_COOKIE = "gl_refresh";
/** How this browser last signed in ("google" | "password"), so the account page can say so. Not a secret. */
export const METHOD_COOKIE = "gl_signin";
/** A one-time notice to show after a redirect (e.g. "your password no longer works"). */
export const NOTICE_COOKIE = "gl_notice";
/**
 * One "Continue with Google" round trip in progress: state, nonce, PKCE verifier, where to go next
 * and whether it signs in or connects. Set by /auth/google/start, read once by the callback. One
 * cookie per round trip, named after its state (see flowCookieName), so two tabs don't clash.
 */
export const GOOGLE_FLOW_COOKIE = "gl_gflow";
/** Set when the API says Google sign-in is off, so the button stays hidden for a while. Not a secret. */
export const GOOGLE_OFF_COOKIE = "gl_google_off";
/**
 * The email of an account that must log in with its password before Google can be connected
 * (LINK_REQUIRES_PASSWORD), so the login form can fill it in. Cleared when a session starts.
 */
export const LINK_EMAIL_COOKIE = "gl_link_email";
/** The demo session from before the API. Deleted whenever a real session starts or ends. */
const LEGACY_DEMO_COOKIE = "gl_demo_session";

const ACCESS_MAX_S = 15 * 60;
/** Drop the access cookie a little before the token expires, so we never send a dead one. */
const ACCESS_SKEW_S = 30;
const REFRESH_MAX_S = 30 * 24 * 60 * 60;

export type Tokens = { accessToken: string; refreshToken: string };
export type SignInMethod = "google" | "password";

type CookieOptions = { httpOnly: true; secure: boolean; sameSite: "lax"; path: "/"; maxAge: number };

/** Both `cookies()` (Server Actions, Route Handlers) and `NextResponse.cookies` (proxy) fit this. */
export type CookieWriter = {
  set(name: string, value: string, options?: Partial<CookieOptions>): unknown;
  delete(name: string): unknown;
};
export type CookieReader = { get(name: string): { value: string } | undefined };

export const cookieOptions = (maxAge: number): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge,
});

/** Seconds until the JWT's `exp`, read without verifying it (the API verifies). Null if unreadable. */
function secondsLeft(jwt: string): number | null {
  try {
    const payload: unknown = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8"));
    if (payload && typeof payload === "object" && "exp" in payload && typeof payload.exp === "number") {
      return Math.floor(payload.exp - Date.now() / 1000);
    }
  } catch {
    // Not a JWT we can read: fall back to the API's 15 minutes.
  }
  return null;
}

export function readTokens(jar: CookieReader): { accessToken?: string; refreshToken?: string } {
  return { accessToken: jar.get(ACCESS_COOKIE)?.value || undefined, refreshToken: jar.get(REFRESH_COOKIE)?.value || undefined };
}

export function writeTokens(jar: CookieWriter, tokens: Tokens) {
  const left = secondsLeft(tokens.accessToken) ?? ACCESS_MAX_S;
  const accessMaxAge = Math.min(ACCESS_MAX_S, left - ACCESS_SKEW_S);
  if (accessMaxAge > 0) jar.set(ACCESS_COOKIE, tokens.accessToken, cookieOptions(accessMaxAge));
  else jar.delete(ACCESS_COOKIE);
  jar.set(REFRESH_COOKIE, tokens.refreshToken, cookieOptions(REFRESH_MAX_S));
  jar.delete(LEGACY_DEMO_COOKIE);
}

export function writeMethod(jar: CookieWriter, method: SignInMethod) {
  jar.set(METHOD_COOKIE, method, cookieOptions(REFRESH_MAX_S));
}

export function clearSessionCookies(jar: CookieWriter) {
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
  jar.delete(METHOD_COOKIE);
  jar.delete(LEGACY_DEMO_COOKIE);
}

import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "@/lib/site";
import { GOOGLE_FLOW_COOKIE } from "@/lib/auth/cookies";
import { safeNext } from "@/lib/auth/validate";

/**
 * "Continue with Google" as a full-page redirect: OAuth 2.0 authorization code flow with PKCE.
 *
 * /auth/google/start makes a state, a nonce and a PKCE verifier, keeps them in one httpOnly cookie
 * and sends the browser to Google's account chooser. Google sends it back to /auth/google/callback
 * with a one-time code; the callback checks the state and hands { code, codeVerifier, redirectUri,
 * nonce } to the API, which swaps the code for the ID token with the client secret (only the API
 * has it) and checks the nonce. The browser never sees a Google token or one of ours.
 */

export const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";

/** Public: the Web OAuth client id. GOOGLE_CLIENT_ID wins if set; the NEXT_PUBLIC_ one also tells pages to show the button. */
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || undefined;

/**
 * Must match an Authorized redirect URI of the OAuth client exactly. Built from SITE_URL (never the
 * Host header, which a client can set), so local dev is http://localhost:3000/auth/google/callback.
 */
export const GOOGLE_REDIRECT_URI = `${SITE_URL}/auth/google/callback`;

/** How long someone may spend at Google's account chooser before the round trip expires. */
export const FLOW_TTL_S = 10 * 60;

export type GoogleMode = "signin" | "connect";

export type GoogleFlow = { state: string; nonce: string; verifier: string; next: string; mode: GoogleMode; until: number };

const UNRESERVED = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

/** 64 characters from RFC 7636's unreserved set. 66 symbols: rejection sampling keeps every character equally likely. */
function codeVerifier(): string {
  let out = "";
  while (out.length < 64) {
    for (const byte of randomBytes(96)) {
      // 198 = 3 × 66: bytes at or above it would favour the first characters, so they're skipped.
      if (byte < 198) out += UNRESERVED[byte % 66];
      if (out.length === 64) break;
    }
  }
  return out;
}

/** States are 32 random bytes in base64url; anything else in ?state= is no round trip of ours. */
const STATE = /^[A-Za-z0-9_-]{43}$/;

/** The cookie holding the round trip that sent this state to Google, or null for a malformed state. */
export function flowCookieName(state: string | null): string | null {
  return state && STATE.test(state) ? `${GOOGLE_FLOW_COOKIE}_${state.slice(0, 16)}` : null;
}

/** A new round trip: the cookie (name and value) to keep, and the Google URL to send the browser to. */
export function startFlow(next: string, mode: GoogleMode, clientId: string): { name: string; cookie: string; url: string } {
  const flow: GoogleFlow = {
    state: randomBytes(32).toString("base64url"),
    nonce: randomBytes(32).toString("base64url"),
    verifier: codeVerifier(),
    next: safeNext(next),
    mode,
    until: Date.now() + FLOW_TTL_S * 1000,
  };
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return {
    name: `${GOOGLE_FLOW_COOKIE}_${flow.state.slice(0, 16)}`,
    cookie: Buffer.from(JSON.stringify(flow)).toString("base64url"),
    url: url.toString(),
  };
}

/** The round trip kept in the cookie, or null if it is missing, malformed or expired. */
export function readFlow(value: string | undefined): GoogleFlow | null {
  if (!value || value.length > 1024) return null;
  try {
    const data: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!data || typeof data !== "object") return null;
    const { state, nonce, verifier, next, mode, until } = data as Record<string, unknown>;
    if (
      typeof state !== "string" ||
      typeof nonce !== "string" ||
      typeof verifier !== "string" ||
      !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) ||
      typeof next !== "string" ||
      (mode !== "signin" && mode !== "connect") ||
      typeof until !== "number" ||
      until < Date.now()
    ) {
      return null;
    }
    return { state, nonce, verifier, next: safeNext(next), mode, until };
  } catch {
    return null;
  }
}

/** Constant-time comparison of the state Google sent back with the one we kept. */
export function sameState(expected: string, received: string | null): boolean {
  if (received === null) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Where sign-in errors and cancellations go: the login page, carrying `next` through. */
export function loginPath(next: string) {
  return next === "/" ? "/login" : `/login?${new URLSearchParams({ next })}`;
}

/** `path` with ?error=<key> added; the page turns the key into a message (see google-errors.ts). */
export function withError(path: string, error: string) {
  const url = new URL(path, "http://gearloop.invalid");
  url.searchParams.set("error", error);
  return url.pathname + url.search;
}

/** A redirect that is never cached. Our own pages get a relative Location, so the Host header plays no part. */
export function redirect(location: string, status = 303) {
  return new Response(null, { status, headers: { Location: location, "Cache-Control": "no-store" } });
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * DEMO SESSION, until the API exists. It stores who is "logged in" in an httpOnly cookie so the
 * UI can show logged-in states. It is not authentication: there is no user store or password
 * check. When the API lands, replace this file with its JWT access token + rotating refresh
 * token cookie (PRD FR-01) and keep the same getSession() shape for the UI.
 *
 * The cookie is signed (HMAC-SHA256 with SESSION_SECRET), so it can't be edited to claim another
 * user: a cookie with a missing or wrong signature counts as logged out. Set SESSION_SECRET (a long
 * random string, e.g. `openssl rand -base64 32`) on every deployed environment.
 */

export type SessionUser = { name: string; email: string; phone?: string };

const COOKIE = "gl_demo_session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;
/** Local development only. Production refuses to sign or trust cookies without a real secret. */
const DEV_SECRET = "gearloop-dev-only-session-secret";

function secret() {
  const value = process.env.SESSION_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set (32+ characters) to sign session cookies.");
  }
  return DEV_SECRET;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** The payload if its signature matches, else null. Compared in constant time. */
function verify(raw: string): string | null {
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(sign(payload));
  return given.length === expected.length && timingSafeEqual(given, expected) ? payload : null;
}

export async function getSession(): Promise<SessionUser | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  let payload: string | null;
  try {
    payload = verify(raw);
  } catch {
    // No SESSION_SECRET in production: fail closed (logged out) rather than break every page.
    return null;
  }
  if (!payload) return null;
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      data &&
      typeof data === "object" &&
      "name" in data &&
      "email" in data &&
      typeof data.name === "string" &&
      typeof data.email === "string"
    ) {
      const phone = "phone" in data && typeof data.phone === "string" ? data.phone : undefined;
      return { name: data.name.slice(0, 60), email: data.email.slice(0, 254), phone };
    }
  } catch {
    // A cookie we can't read counts as logged out.
  }
  return null;
}

/** Server Actions only: cookies can't be set while a page renders. */
export async function startSession(user: SessionUser) {
  const payload = Buffer.from(JSON.stringify(user)).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: THIRTY_DAYS,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

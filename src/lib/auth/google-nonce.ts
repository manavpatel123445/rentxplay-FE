import "server-only";
import { randomBytes } from "node:crypto";
import { NONCE_COOKIE, cookieOptions, type CookieReader, type CookieWriter } from "./cookies";

/**
 * Google Sign-In nonces (replay protection). The button asks for one before it starts, Google puts
 * it in the ID token it signs, and the API checks the token's nonce matches the one we send. We only
 * send a nonce this browser was given (kept in an httpOnly cookie) and each works once.
 *
 * The cookie keeps a few, newest first, so two open login tabs don't cancel each other out.
 * Format: "<nonce>.<expiresAtMs>~<nonce>.<expiresAtMs>"; nonces are base64url, so never contain . or ~.
 */
const NONCE_TTL_S = 5 * 60;
const KEEP = 4;

type Entry = { nonce: string; until: number };

function read(jar: CookieReader): Entry[] {
  const now = Date.now();
  return (jar.get(NONCE_COOKIE)?.value ?? "")
    .split("~")
    .map((part) => {
      const [nonce = "", until = ""] = part.split(".");
      return { nonce, until: Number(until) };
    })
    .filter((entry) => /^[A-Za-z0-9_-]{43}$/.test(entry.nonce) && entry.until > now);
}

function write(jar: CookieWriter, entries: Entry[]) {
  if (!entries.length) {
    jar.delete(NONCE_COOKIE);
    return;
  }
  jar.set(NONCE_COOKIE, entries.map((e) => `${e.nonce}.${e.until}`).join("~"), cookieOptions(NONCE_TTL_S));
}

/** A new 32-byte nonce, remembered for 5 minutes. Route Handlers and Server Actions only. */
export function createNonce(jar: CookieReader & CookieWriter): string {
  const nonce = randomBytes(32).toString("base64url");
  write(jar, [{ nonce, until: Date.now() + NONCE_TTL_S * 1000 }, ...read(jar)].slice(0, KEEP));
  return nonce;
}

/**
 * A string claim of a Google ID token, read without verifying it (the API verifies the signature
 * and the nonce). Used for the nonce, so a token made before the button got a newer nonce still
 * works, and for the email, only to fill in the login form.
 */
export function claimOf(idToken: string, name: "nonce" | "email"): string | null {
  try {
    const payload: unknown = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8"));
    if (payload && typeof payload === "object" && name in payload) {
      const value: unknown = Reflect.get(payload, name);
      return typeof value === "string" ? value : null;
    }
  } catch {
    // Not a JWT we can read.
  }
  return null;
}

/** True if this browser was given `nonce` and it hasn't expired; forgets it either way (one use). */
export function takeNonce(jar: CookieReader & CookieWriter, nonce: string): boolean {
  const entries = read(jar);
  const found = entries.some((e) => e.nonce === nonce);
  write(jar, entries.filter((e) => e.nonce !== nonce));
  return found;
}

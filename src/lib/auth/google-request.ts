import "server-only";
import { cookies } from "next/headers";
import { claimOf, takeNonce } from "./google-nonce";

/**
 * The shared front half of the Google Route Handlers (/auth/google/callback and /auth/google/connect).
 * The ID token travels in a JSON body to a Route Handler, never as a Server Action argument, because
 * Next.js logs those in development and the token must never land in a log.
 */

export type GoogleReply = { redirectTo: string } | { error: string; unavailable?: true; login?: true };

export const reply = (body: GoogleReply, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const MAX_CREDENTIAL = 4096;

/**
 * Checks the request came from our own page, reads { credential, next } and uses up the token's
 * nonce (it must be one this browser was given). A Response to send back when anything is off.
 */
export async function readGoogleRequest(
  request: Request,
  again: string,
): Promise<{ credential: string; nonce: string; next: unknown } | Response> {
  // Only our own pages may post here; a JSON body also forces a CORS preflight for any other site.
  const site = request.headers.get("sec-fetch-site");
  if ((site !== null && site !== "same-origin") || !request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: again }, 403);
  }

  let credential: unknown;
  let next: unknown;
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object") {
      credential = "credential" in body ? body.credential : undefined;
      next = "next" in body ? body.next : undefined;
    }
  } catch {
    return reply({ error: again }, 400);
  }
  if (typeof credential !== "string" || !credential || credential.length > MAX_CREDENTIAL) {
    return reply({ error: again }, 400);
  }

  const nonce = claimOf(credential, "nonce");
  if (!nonce) return reply({ error: again }, 400);
  if (!takeNonce(await cookies(), nonce)) {
    return reply({ error: "That took a little too long. Try again." }, 400);
  }
  return { credential, nonce, next };
}

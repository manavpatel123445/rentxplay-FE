import { cookies } from "next/headers";
import { createNonce } from "@/lib/auth/google-nonce";

/**
 * POST: a fresh nonce for Google Sign-In, also kept in an httpOnly cookie for 5 minutes so
 * signInWithGoogle can check the ID token was made for this browser. A Route Handler, not a Server
 * Action, so setting the cookie doesn't re-render the login page.
 */
export async function POST(request: Request) {
  // Only our own pages ask for one.
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") {
    return Response.json({ error: { code: "FORBIDDEN", message: "Not allowed." } }, { status: 403 });
  }
  const nonce = createNonce(await cookies());
  return Response.json({ nonce }, { headers: { "Cache-Control": "no-store" } });
}

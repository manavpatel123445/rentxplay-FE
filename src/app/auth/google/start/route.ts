import { cookies } from "next/headers";
import { GOOGLE_OFF_COOKIE, readTokens } from "@/lib/auth/cookies";
import { FLOW_TTL_S, GOOGLE_CLIENT_ID, loginPath, redirect, startFlow, withError, type GoogleMode } from "@/lib/auth/google-flow";
import { safeNext } from "@/lib/auth/validate";

/**
 * GET /auth/google/start?next=/path[&mode=connect]: where the "Continue with Google" link goes.
 * Keeps a new state, nonce and PKCE verifier in an httpOnly cookie, then sends the whole page to
 * Google's account chooser. See src/lib/auth/google-flow.ts.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mode: GoogleMode = params.get("mode") === "connect" ? "connect" : "signin";
  const next = mode === "connect" ? "/account" : safeNext(params.get("next"));
  const jar = await cookies();
  const back = mode === "connect" ? "/account" : loginPath(next);

  if (!GOOGLE_CLIENT_ID || jar.get(GOOGLE_OFF_COOKIE)) return redirect(withError(back, "google_unavailable"));
  // Connecting needs a session to connect to; log in first and come back to the account page.
  if (mode === "connect" && !readTokens(jar).refreshToken && !readTokens(jar).accessToken) {
    return redirect(loginPath("/account"));
  }

  const { name, cookie, url } = startFlow(next, mode, GOOGLE_CLIENT_ID);
  jar.set(name, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: sent on Google's top-level redirect back to the callback, never on cross-site POSTs.
    sameSite: "lax",
    // Only the callback needs it.
    path: "/auth/google",
    maxAge: FLOW_TTL_S,
  });
  return redirect(url, 302);
}

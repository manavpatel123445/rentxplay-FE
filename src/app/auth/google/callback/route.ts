import { cookies } from "next/headers";
import { ApiError, api } from "@/lib/api/client";
import { LINK_EMAIL_COOKIE, NOTICE_COOKIE, cookieOptions } from "@/lib/auth/cookies";
import { claimOf } from "@/lib/auth/google-nonce";
import { readGoogleRequest, reply } from "@/lib/auth/google-request";
import { TRY_AGAIN, commonMessage, parseSession } from "@/lib/auth/responses";
import { startSession } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/validate";

/**
 * POST { credential, next }: signs in (or up) with the Google ID token <GoogleButton /> got back.
 * Answers { redirectTo } on success, else { error, unavailable?, login? }. The session tokens go into
 * httpOnly cookies, never into the body. See google-request.ts for why this isn't a Server Action.
 */

const GOOGLE_AGAIN = "Google sign-in didn't go through. Try Continue with Google again.";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const read = await readGoogleRequest(request, GOOGLE_AGAIN);
  if (read instanceof Response) return read;
  const { credential, nonce, next } = read;
  const jar = await cookies();

  try {
    const session = parseSession(await api("/auth/google", { body: { idToken: credential, nonce, client: "mobile" } }));
    await startSession(session.tokens, "google");
    if (session.passwordRemoved) jar.set(NOTICE_COOKIE, "password-removed", cookieOptions(5 * 60));
  } catch (error) {
    if (!(error instanceof ApiError)) return reply({ error: TRY_AGAIN }, 500);
    switch (error.code) {
      case "LINK_REQUIRES_PASSWORD": {
        // The login form fills this in. Google's claim is only a convenience here: the API checked it.
        const email = claimOf(credential, "email")?.trim().toLowerCase();
        if (email && email.length <= 254 && EMAIL.test(email)) jar.set(LINK_EMAIL_COOKIE, email, cookieOptions(10 * 60));
        return reply(
          {
            login: true,
            error: "There's already an account with this email. Log in with your password, then connect Google from your account page.",
          },
          409,
        );
      }
      case "GOOGLE_SIGNIN_UNAVAILABLE":
        return reply({ unavailable: true, error: "Google sign-in isn't available right now. Use your email and password." }, 503);
      case "EMAIL_NOT_VERIFIED":
        return reply({ error: "Google hasn't verified this email. Verify it with Google first." }, 403);
      case "GOOGLE_ACCOUNT_MISMATCH":
        return reply({ error: "This email is linked to a different Google account. Sign in with that one." }, 409);
      case "INVALID_GOOGLE_TOKEN":
      case "VALIDATION_FAILED":
        return reply({ error: GOOGLE_AGAIN }, 400);
      case "UNAUTHENTICATED":
        return reply({ error: "This account was deleted. Sign up again to keep renting." }, 401);
      default:
        return reply({ error: commonMessage(error) }, error.status >= 400 ? error.status : 502);
    }
  }
  return reply({ redirectTo: safeNext(next) });
}

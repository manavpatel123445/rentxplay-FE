import { cookies } from "next/headers";
import { ApiError, authedApi } from "@/lib/api/client";
import { NOTICE_COOKIE, cookieOptions, writeMethod } from "@/lib/auth/cookies";
import { readGoogleRequest, reply } from "@/lib/auth/google-request";
import { TRY_AGAIN, commonMessage } from "@/lib/auth/responses";
import { parseUser } from "@/lib/auth/session";

/**
 * POST { credential }: connects the Google account behind this ID token to the logged-in account
 * (POST /me/google, as the user, with the proxy headers). The account page's Connect Google button
 * posts here. Answers { redirectTo: "/account" } on success, else { error, unavailable? }.
 */

const CONNECT_AGAIN = "Try connecting Google again.";

export async function POST(request: Request) {
  const read = await readGoogleRequest(request, CONNECT_AGAIN);
  if (read instanceof Response) return read;
  const { credential, nonce } = read;

  try {
    parseUser(await authedApi("/me/google", { body: { idToken: credential, nonce } }));
  } catch (error) {
    if (!(error instanceof ApiError)) return reply({ error: TRY_AGAIN }, 500);
    switch (error.code) {
      case "GOOGLE_EMAIL_MISMATCH":
        // The API's message names the account's email: "Use the Google account for <email>."
        return reply({ error: error.message.startsWith("Use the Google account for") ? error.message : "Use the Google account for your GearLoop email." }, 409);
      case "GOOGLE_ACCOUNT_IN_USE":
        return reply({ error: "That Google account is already used by another GearLoop account." }, 409);
      case "GOOGLE_ALREADY_CONNECTED":
        return reply({ error: "A different Google account is already connected." }, 409);
      case "INVALID_GOOGLE_TOKEN":
      case "VALIDATION_FAILED":
        return reply({ error: CONNECT_AGAIN }, 400);
      case "EMAIL_NOT_VERIFIED":
        return reply({ error: "Google hasn't verified this email. Verify it with Google first." }, 403);
      case "GOOGLE_SIGNIN_UNAVAILABLE":
        return reply({ unavailable: true, error: "Google isn't available right now. Try connecting it later." }, 503);
      case "UNAUTHENTICATED":
        return reply({ error: "Your session ended. Log in again, then connect Google." }, 401);
      default:
        return reply({ error: commonMessage(error) }, error.status >= 400 ? error.status : 502);
    }
  }

  const jar = await cookies();
  // From now on this browser shows "Signed in with Google", and the page says Google is connected.
  writeMethod(jar, "google");
  jar.set(NOTICE_COOKIE, "google-connected", cookieOptions(5 * 60));
  return reply({ redirectTo: "/account" });
}

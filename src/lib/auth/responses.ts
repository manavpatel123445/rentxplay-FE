import "server-only";
import { ApiError } from "@/lib/api/client";
import { parseUser } from "./session";

/** Shared by the auth Server Actions and the Google sign-in Route Handler. */

export const TRY_AGAIN = "Something went wrong on our side. Wait a moment, then try again.";

/** The session the API answers sign-up, log-in and Google sign-in with (client "mobile": tokens in the body). */
export function parseSession(data: unknown) {
  if (
    data &&
    typeof data === "object" &&
    "user" in data &&
    "accessToken" in data &&
    "refreshToken" in data &&
    typeof data.accessToken === "string" &&
    typeof data.refreshToken === "string"
  ) {
    return {
      user: parseUser(data.user),
      tokens: { accessToken: data.accessToken, refreshToken: data.refreshToken },
      passwordRemoved: "passwordRemoved" in data && data.passwordRemoved === true,
    };
  }
  throw new ApiError(502, "BAD_RESPONSE", TRY_AGAIN);
}

function waitText(seconds: number | undefined) {
  if (!seconds || seconds <= 60) return "a minute";
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minutes`;
}

/** Errors every auth call can get, as a line for the whole form. */
export function commonMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return TRY_AGAIN;
  switch (error.code) {
    case "RATE_LIMITED":
      return `Too many tries. Wait ${waitText(error.retryAfter)}, then try again.`;
    case "SERVER_BUSY":
      return "Lots of people are signing in right now. Try again in a few seconds.";
    case "ACCOUNT_BLOCKED":
      return "This account is blocked. Contact support to find out why.";
    case "API_UNREACHABLE":
      return "We couldn't reach GearLoop just now. Check your connection, wait a moment, then try again.";
    default:
      return TRY_AGAIN;
  }
}


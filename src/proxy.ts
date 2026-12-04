import { NextResponse, type NextRequest } from "next/server";
import { refreshTokens, sessionIsOver, visitorIp } from "@/lib/api/client";
import { ACCESS_COOKIE, REFRESH_COOKIE, clearSessionCookies, readTokens, writeTokens } from "@/lib/auth/cookies";

/**
 * Renews the session before a page renders. Pages can't write cookies while they render, so when
 * the 15-minute access cookie has run out but the refresh cookie is still there, refresh here:
 * the new tokens go on the response (for the browser) and on the request (so this very render
 * sees them). Parallel requests with the same refresh token share one refresh (see refreshTokens).
 *
 * This only keeps sessions alive; it decides nothing about access. Pages and Server Actions still
 * check getSession() themselves.
 */
export async function proxy(request: NextRequest) {
  const { accessToken, refreshToken } = readTokens(request.cookies);
  if (accessToken || !refreshToken) return NextResponse.next();
  // Prefetches are often abandoned before their response arrives; a rotated refresh token the
  // browser never receives would later look stolen and end every session. Refresh on real requests.
  if (isPrefetch(request.headers)) return NextResponse.next();

  try {
    const pending = refreshTokens(refreshToken, { ip: visitorIp(request.headers) ?? null, busyRetries: 0 });
    if (!pending) return NextResponse.next();
    const fresh = await pending;
    request.cookies.set(ACCESS_COOKIE, fresh.accessToken);
    request.cookies.set(REFRESH_COOKIE, fresh.refreshToken);
    const response = NextResponse.next({ request: { headers: request.headers } });
    writeTokens(response.cookies, fresh);
    return response;
  } catch (error) {
    // Busy or unreachable API: keep the cookies and try again on the next request.
    if (!sessionIsOver(error)) return NextResponse.next();
    request.cookies.delete(REFRESH_COOKIE);
    const response = NextResponse.next({ request: { headers: request.headers } });
    clearSessionCookies(response.cookies);
    return response;
  }
}

function isPrefetch(headers: Headers) {
  return (
    headers.has("next-router-prefetch") ||
    headers.has("next-router-segment-prefetch") ||
    /prefetch/i.test(headers.get("sec-purpose") ?? headers.get("purpose") ?? "")
  );
}

export const config = {
  // Pages and Server Actions only: not build assets, images or files from public/.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)"],
};

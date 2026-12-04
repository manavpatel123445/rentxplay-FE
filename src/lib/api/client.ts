import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { clearSessionCookies, readTokens, writeTokens, type Tokens } from "@/lib/auth/cookies";

/**
 * The one way this Next.js server talks to the RentXPlay API (backend-for-frontend): the browser
 * never calls the API and never sees a token. Every request carries
 * - X-Web-Proxy-Key: WEB_PROXY_SECRET, so the API believes
 * - X-Client-IP: the visitor's address, so the API rate-limits each visitor by their own IP
 *   instead of all of them as this server's one IP.
 * Errors from the API are always { error: { code, message, fields? } } and become ApiError.
 * Responses come back as `unknown`: callers parse them (see src/lib/auth/session.ts).
 */

const DEV_API_URL = "http://localhost:4000/api/v1";

function apiUrl(): string {
  const value = process.env.API_URL;
  if (value) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`API_URL must be an absolute URL (got "${value}").`);
    }
    if (url.username || url.password || (url.protocol !== "https:" && url.protocol !== "http:")) {
      throw new Error("API_URL must be an http(s) URL without embedded credentials.");
    }
    return value.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV === "production") throw new Error("API_URL must be set, e.g. https://api.rentxplay.in/api/v1.");
  return DEV_API_URL;
}

const PUBLIC_SECRETS = new Set(["ci-only-secret-not-used-anywhere-else-0123456789"]);
let warnedNoProxySecret = false;
function proxySecret(): string | undefined {
  const value = process.env.WEB_PROXY_SECRET;
  const strong =
    value !== undefined &&
    value.length >= 32 &&
    (process.env.NODE_ENV !== "production" || (new Set(value).size >= 16 && !PUBLIC_SECRETS.has(value)));
  if (strong) return value;
  if (!warnedNoProxySecret) {
    warnedNoProxySecret = true;
    console.error(
      "WEB_PROXY_SECRET is missing, weak or shorter than 32 characters: the API will rate-limit every visitor as this server's IP, and will refuse Google sign-in without a nonce check.",
    );
  }
  return undefined;
}

export type ApiFields = Record<string, string>;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: ApiFields,
    /** Seconds, from the Retry-After header (429, 503). */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isApiError = (error: unknown, code?: string): error is ApiError =>
  error instanceof ApiError && (code === undefined || error.code === code);

/**
 * The visitor's IP as our hosting reports it. Never the left of x-forwarded-for: visitors can write
 * that themselves, and proxies append to it. Instead, either
 * - CLIENT_IP_HEADER: a header only the platform sets (e.g. cf-connecting-ip, x-vercel-forwarded-for), or
 * - the entry TRUSTED_PROXY_COUNT places from the right of x-forwarded-for (default 1: the address
 *   our closest proxy saw; 2 with e.g. Cloudflare in front of Render). Next.js sets the header to the
 *   socket address when there is no proxy, as in local dev. With fewer entries than that, no IP
 *   is sent (x-real-ip only counts when CLIENT_IP_HEADER names it).
 * Only valid IPs are sent; anything else is dropped.
 */
export function visitorIp(source: Pick<Headers, "get">): string | undefined {
  const header = process.env.CLIENT_IP_HEADER?.trim().toLowerCase();
  let candidate: string | undefined;
  if (header) {
    candidate = source.get(header)?.split(",")[0]?.trim();
  } else {
    const hops = (source.get("x-forwarded-for") ?? "").split(",").map((hop) => hop.trim()).filter(Boolean);
    const count = Math.max(1, Math.floor(Number(process.env.TRUSTED_PROXY_COUNT)) || 1);
    // Fewer hops than trusted proxies: the request skipped one of them, so no entry (and no
    // x-real-ip, which the visitor could write) can be trusted. Send no IP rather than theirs.
    candidate = hops.length >= count ? hops[hops.length - count] : undefined;
  }
  return candidate && isIP(candidate) !== 0 ? candidate : undefined;
}

export type ApiRequest = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: Record<string, unknown>;
  accessToken?: string;
  /**
   * The visitor's IP. Left out: read from the incoming request (Server Components, Actions, Route
   * Handlers). The proxy passes it in, or null when unknown.
   */
  ip?: string | null;
  /**
   * How many times to retry 503 SERVER_BUSY (default 3). 0 where someone is waiting on a page to
   * render (the proxy, the session check): a quick "try again" beats a frozen page.
   */
  busyRetries?: number;
};

/** 503 SERVER_BUSY: wait Retry-After plus 0–2 s of jitter, then try again, up to this many times. */
const BUSY_RETRIES = 3;
const MAX_BUSY_WAIT_S = 10;
const TIMEOUT_MS = 15_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryAfterOf(res: Response): number | undefined {
  const value = Number(res.headers.get("retry-after"));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

async function errorOf(res: Response): Promise<ApiError> {
  let code = "HTTP_" + res.status;
  let message = "Something went wrong. Wait a moment, then try again.";
  let fields: ApiFields | undefined;
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "error" in data && data.error && typeof data.error === "object") {
      const error = data.error;
      if ("code" in error && typeof error.code === "string") code = error.code;
      if ("message" in error && typeof error.message === "string") message = error.message;
      if ("fields" in error && error.fields && typeof error.fields === "object") {
        fields = Object.fromEntries(
          Object.entries(error.fields).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        );
      }
    }
  } catch {
    // Not JSON (a proxy's error page): keep the generic message.
  }
  return new ApiError(res.status, code, message, fields, retryAfterOf(res));
}

/**
 * One API call. Returns the parsed JSON body (undefined when there is none, e.g. 202 or 204), throws ApiError for any error
 * status, and retries 503 SERVER_BUSY by itself. Calls made as the logged-in user go through
 * `authedApi()` below, which adds the access token and refreshes it when the API says so.
 */
export async function api(path: string, request: ApiRequest = {}): Promise<unknown> {
  const ip = request.ip === undefined ? visitorIp(await headers()) : (request.ip ?? undefined);
  const secret = proxySecret();
  const init: RequestInit = {
    method: request.method ?? (request.body ? "POST" : "GET"),
    headers: {
      Accept: "application/json",
      ...(request.body ? { "Content-Type": "application/json" } : {}),
      ...(request.accessToken ? { Authorization: `Bearer ${request.accessToken}` } : {}),
      ...(secret ? { "X-Web-Proxy-Key": secret } : {}),
      ...(secret && ip ? { "X-Client-IP": ip } : {}),
    },
    body: request.body ? JSON.stringify(request.body) : undefined,
    cache: "no-store",
    redirect: "error",
  };
  const url = apiUrl() + path;

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (cause) {
      // Next.js ends prerenders by rejecting pending fetches; that must reach Next.js, not look like an outage.
      unstable_rethrow(cause);
      console.error(`API ${init.method} ${path} failed to connect`, cause);
      throw new ApiError(0, "API_UNREACHABLE", "We couldn't reach GearLoop just now. Wait a moment, then try again.");
    }
    if (res.ok) {
      // 204, and 202s like POST /auth/password/forgot, have no body.
      const text = await res.text().catch(() => "");
      if (!text) return undefined;
      try {
        return JSON.parse(text) as unknown;
      } catch {
        throw new ApiError(res.status, "BAD_RESPONSE", "Something went wrong. Wait a moment, then try again.");
      }
    }
    const error = await errorOf(res);
    if (error.code === "SERVER_BUSY" && attempt < (request.busyRetries ?? BUSY_RETRIES)) {
      const wait = Math.min(error.retryAfter ?? 1, MAX_BUSY_WAIT_S);
      await sleep(wait * 1000 + Math.random() * 2000);
      continue;
    }
    throw error;
  }
}

/* ------------------------------------------------------------------------------------------------
 * Tokens: refresh, shared between parallel requests, and calls made as the logged-in user.
 * --------------------------------------------------------------------------------------------- */

const TOKEN_EXPIRED = "TOKEN_EXPIRED";
const loggedOut = () => new ApiError(401, "UNAUTHENTICATED", "Log in to continue.");
/**
 * Only the refresh cookie, and nothing refreshed it (the proxy skipped a prefetch, or the API was
 * busy or down). The session may well be fine: callers should say "try again", not "log in".
 */
export const SESSION_NOT_RENEWED = "SESSION_NOT_RENEWED";
const notRenewed = () => new ApiError(503, SESSION_NOT_RENEWED, "We couldn't check your session just now. Wait a moment, then try again.");

function parseTokens(data: unknown): Tokens {
  if (
    data &&
    typeof data === "object" &&
    "accessToken" in data &&
    "refreshToken" in data &&
    typeof data.accessToken === "string" &&
    typeof data.refreshToken === "string"
  ) {
    return { accessToken: data.accessToken, refreshToken: data.refreshToken };
  }
  throw new ApiError(502, "BAD_RESPONSE", "Something went wrong. Wait a moment, then try again.");
}

/**
 * Refreshes in flight or done moments ago, keyed by a hash of the refresh token they used. Refresh
 * tokens rotate: if two tabs (or a page and its prefetches) refresh with the same token at once,
 * only the first may call the API; the rest get its result. Kept for 30 s, the API's own grace
 * window for one parallel refresh, so requests already sent with the old cookie still find the new
 * pair. Lives on globalThis because the proxy and the app are separate bundles in one process.
 * With several server instances each has its own map, and the API's grace window covers the rest.
 */
type Flight = { promise: Promise<Tokens>; until: number };
const FLIGHT_MS = 30_000;
const FLIGHTS = Symbol.for("gearloop.refreshFlights");
const store = globalThis as typeof globalThis & { [FLIGHTS]?: Map<string, Flight> };
const flights = (store[FLIGHTS] ??= new Map<string, Flight>());

const keyOf = (refreshToken: string) => createHash("sha256").update(refreshToken).digest("base64url");

/**
 * New tokens for `refreshToken`: POST /auth/refresh, once per token however many callers ask.
 * `reuseOnly` never calls the API, it only returns a refresh another request already made; use it
 * where the new cookies can't be saved (while a page renders), because a rotated refresh token the
 * browser never receives would log the person out. Null when there is nothing to reuse.
 */
export function refreshTokens(
  refreshToken: string,
  options: { ip?: string | null; reuseOnly?: boolean; busyRetries?: number } = {},
): Promise<Tokens> | null {
  const now = Date.now();
  for (const [key, flight] of flights) if (flight.until <= now) flights.delete(key);

  const key = keyOf(refreshToken);
  const existing = flights.get(key);
  if (existing) return existing.promise;
  if (options.reuseOnly) return null;

  const promise = api("/auth/refresh", { body: { refreshToken, client: "mobile" }, ip: options.ip, busyRetries: options.busyRetries }).then(parseTokens);
  flights.set(key, { promise, until: now + FLIGHT_MS });
  // Only "this token is dead" (401/403) is worth remembering. A network failure, 429 or 5xx says
  // nothing about the token: let the next request try again.
  promise.catch((error: unknown) => {
    if (!(error instanceof ApiError && (error.status === 401 || error.status === 403))) flights.delete(key);
  });
  return promise;
}

/** True when the API says the refresh token (so the session) is gone, not that it is just busy. */
export const sessionIsOver = (error: unknown) => error instanceof ApiError && (error.status === 401 || error.status === 403);

export type AuthedOptions = {
  /**
   * "rotate" (default): may refresh and save the new cookies. Only where cookies can be written:
   * Server Actions and Route Handlers.
   * "reuse": while a page renders. Cookies can't be written then, so it only reuses a refresh made
   * moments ago by a parallel request; the proxy (src/proxy.ts) refreshes before pages render.
   */
  refresh?: "rotate" | "reuse";
};

/**
 * An API call as the logged-in user: sends the access token from the session cookie. On 401
 * TOKEN_EXPIRED (it ran out, or its session was refreshed or ended elsewhere) it refreshes once and
 * retries once. Throws ApiError UNAUTHENTICATED when there is no session or it can't be renewed.
 */
export async function authedApi(path: string, request: Omit<ApiRequest, "accessToken"> = {}, options: AuthedOptions = {}): Promise<unknown> {
  const mode = options.refresh ?? "rotate";
  const jar = await cookies();
  const { accessToken, refreshToken } = readTokens(jar);
  if (!accessToken && !refreshToken) throw loggedOut();

  /** `noAccess`: there was no access cookie at all, rather than one the API turned down. */
  async function renew(noAccess = false): Promise<string> {
    if (!refreshToken) throw loggedOut();
    const pending = refreshTokens(refreshToken, { ip: request.ip, reuseOnly: mode === "reuse" });
    if (!pending) throw noAccess ? notRenewed() : loggedOut();
    let fresh: Tokens;
    try {
      fresh = await pending;
    } catch (error) {
      if (mode === "rotate" && sessionIsOver(error)) clearSessionCookies(jar);
      throw sessionIsOver(error) ? loggedOut() : error;
    }
    if (mode === "rotate") writeTokens(jar, fresh);
    return fresh.accessToken;
  }

  const first = accessToken ?? (await renew(true));
  try {
    return await api(path, { ...request, accessToken: first });
  } catch (error) {
    if (!isApiError(error, TOKEN_EXPIRED)) throw error;
  }
  return api(path, { ...request, accessToken: await renew() });
}

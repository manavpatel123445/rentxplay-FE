import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/**
 * Security headers for every response.
 *
 * The CSP leaves out script-src/style-src on purpose: a strict script policy needs a per-request
 * nonce, which forces every page to render dynamically (see the Next.js CSP guide) and would undo
 * static and partial prerendering. Add one through `proxy.ts` once the app has auth or payments
 * pages that need it. When Razorpay Checkout lands, allow its hosts in `form-action` and `frame-src`.
 *
 * "Continue with Google" is a plain link to /auth/google/start, which redirects the whole page to
 * Google and back (OAuth code flow with PKCE): no Google script, frame or fetch, so nothing to allow.
 */
function uploadOrigins(): string[] {
  const raw = process.env.UPLOAD_ORIGIN ?? "";
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      try {
        const url = new URL(entry);
        return url.protocol === "https:" || url.protocol === "http:" ? [url.origin] : [];
      } catch {
        return [];
      }
    });
}

// No default-src either: it is the fallback for script-src and would block Next.js's inline scripts.
function contentSecurityPolicy(isDev: boolean) {
  // Fetches, Server Actions and the dev hot-reload socket go to GearLoop itself; direct item
  // photo uploads may also go to Cloudinary (or a configured S3/R2 upload origin).
  const connectSources = ["'self'", "https://api.cloudinary.com", ...uploadOrigins()];
  return [
    "base-uri 'self'",
    `connect-src ${connectSources.join(" ")}`,
    // Item photos come from this site (/items/*) or the configured media CDN; block inline/unsafe schemes.
    `img-src 'self' data: blob: ${isDev ? "http: " : ""}https:`,
    "font-src 'self'",
    "frame-src 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
}

function buildSecurityHeaders(isDev: boolean) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev) },
    // Stops other sites from framing GearLoop (clickjacking); older browsers read this one.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Location stays available to GearLoop itself for nearby search (PRD FR-12).
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
    // Browsers ignore this over plain http, so it is safe in local dev.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  ];
}

/**
 * Cloudflare quick tunnels (`cloudflared tunnel --url http://localhost:3000`) for sharing the dev
 * server. Next.js blocks dev resources (hot reload) and Server Actions (log in, sign up) from any
 * host but its own, so the tunnel's host must be allowed. Allow only your own tunnel, never
 * *.trycloudflare.com: anyone can open a tunnel there and would pass the origin check too. Start the
 * dev server with DEV_TUNNEL_HOST=<your-name>.trycloudflare.com. Development only: in production
 * the Server Actions origin check stays strict.
 */
const DEV_TUNNEL_HOSTS = process.env.DEV_TUNNEL_HOST ? [process.env.DEV_TUNNEL_HOST] : [];

function makeConfig(isDev: boolean): NextConfig {
  const securityHeaders = buildSecurityHeaders(isDev);
  const config: NextConfig = {
    cacheComponents: true,
    partialPrefetching: true,
    // Don't advertise the framework in an X-Powered-By header.
    poweredByHeader: false,
    async headers() {
      return [
        { source: "/:path*", headers: securityHeaders },
        // Emailed links and OAuth callbacks carry one-time codes/tokens in the address: never send
        // them on in a Referer.
        ...["/reset-password", "/verify-email", "/finish-signup", "/auth/:path*"].map((source) => ({
          source,
          headers: [
            { key: "Referrer-Policy", value: "no-referrer" },
          ],
        })),
        // No Cache-Control here: Next.js overwrites it for pages in production. Private pages read
        // cookies, so they render per request and Next.js marks them uncacheable itself; the
        // /auth Route Handlers send no-store with their redirects.
      ];
    },
    // The API's demo listings keep their photos under "demo/items/<slug>.svg", served from this site
    // (MEDIA_BASE_URL defaults to it); the files live in /public/items.
    async rewrites() {
      return [{ source: "/demo/items/:file", destination: "/items/:file" }];
    },
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
  if (!isDev) return config;
  return {
    ...config,
    allowedDevOrigins: DEV_TUNNEL_HOSTS,
    experimental: { serverActions: { allowedOrigins: DEV_TUNNEL_HOSTS } },
  };
}

export default function nextConfig(phase: string): NextConfig {
  return makeConfig(phase === PHASE_DEVELOPMENT_SERVER);
}

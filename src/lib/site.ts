/**
 * The public address of the web app, for absolute links in share cards, the sitemap and robots.txt.
 * Set SITE_URL in the host's environment (e.g. https://gearloop.example); local dev falls back to localhost.
 */
const LOCAL = "http://localhost:3000";

function siteUrl() {
  const raw = process.env.SITE_URL;
  const production = process.env.NODE_ENV === "production";
  if (!raw) {
    if (production) {
      console.error(
        "SITE_URL is not set: canonical links, the sitemap and share cards will point at localhost. Set it to the public https address.",
      );
    }
    return LOCAL;
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    // Fail fast with a clear message (at build or start) instead of a bare "Invalid URL" on every page.
    throw new Error(`SITE_URL must be an absolute URL such as https://gearloop.example (got "${raw}").`);
  }
  if (production && url.protocol !== "https:") {
    console.error(`SITE_URL should use https in production (got "${raw}").`);
  }
  return url.origin;
}

export const SITE_URL = siteUrl();

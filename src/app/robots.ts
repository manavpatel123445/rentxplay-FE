import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** /robots.txt: crawl listings and search; skip personal and sign-in pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/account", "/bookings", "/lend/new", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/finish-signup"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

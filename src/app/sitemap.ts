import type { MetadataRoute } from "next";
import { listItems } from "@/lib/data/items";
import { categories, categoryPath } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site";

/** /sitemap.xml: the pages worth finding from a search engine. Account and auth pages are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items = await listItems();
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/search`, changeFrequency: "daily", priority: 0.8 },
    ...categories.map((c) => ({
      url: `${SITE_URL}${categoryPath(c.slug)}`,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...items.map((item) => ({
      url: `${SITE_URL}/items/${item.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/lend`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.1 },
  ];
}

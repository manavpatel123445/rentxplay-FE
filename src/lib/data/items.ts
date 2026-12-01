import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import * as source from "@/lib/mock-data";
import type { SearchFilters } from "@/lib/mock-data";
import type { Item } from "@/lib/types";

/**
 * Data Access Layer for listings: the one place pages read items from.
 *
 * Every read is a Next.js cached function ("use cache"), tagged so a change can refresh exactly
 * what it touched: after a booking or listing edit, a Server Action calls
 * `updateTag(itemTag(id))` (or `revalidateTag(ITEMS_TAG)` for everything).
 *
 * Today the source is the in-memory demo data. When the API exists, swap each body for a
 * `fetch()` to it: pages, caching and tags stay as they are.
 */

export const ITEMS_TAG = "items";
export const itemTag = (id: string) => `item:${id}`;

/** All live listings. */
export async function listItems(): Promise<Item[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(ITEMS_TAG);
  return source.items;
}

/**
 * One listing, or null if it doesn't exist (removed or paused). Unknown ids return before the
 * cache, so random ids in URLs can't fill it with entries.
 */
export async function getItem(id: string): Promise<Item | null> {
  if (!source.getItem(id)) return null;
  return getKnownItem(id);
}

async function getKnownItem(id: string): Promise<Item | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(ITEMS_TAG, itemTag(id));
  return source.getItem(id) ?? null;
}

/** Longest search text kept: longer text can't match a title anyway, and keeps cache keys bounded. */
const MAX_QUERY = 60;

/**
 * Search results for one set of filters. Shorter life: availability changes as bookings land.
 * The query is normalised first (trimmed, lower case, single spaces, capped), so near-identical
 * searches share one cache entry and long random text can't create new ones.
 */
export async function searchItems(filters: SearchFilters): Promise<Item[]> {
  const q = filters.q?.trim().toLowerCase().replace(/\s+/g, " ").slice(0, MAX_QUERY) || undefined;
  const category = source.categories.some((c) => c.slug === filters.category) ? filters.category : undefined;
  return searchCached({ ...filters, q, category });
}

async function searchCached(filters: SearchFilters): Promise<Item[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ITEMS_TAG);
  return source.searchItems(filters);
}

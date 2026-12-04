import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ApiError, api, isApiError } from "@/lib/api/client";
import { isCategorySlug, type SearchFilters } from "@/lib/catalogue";
import { addDays, todayInIndiaISO } from "@/lib/dates";
import { AREA_CENTRES, CITY_CENTRE, areaDistanceKm, distanceKm } from "@/lib/geo";
import { localDemoIllustration } from "@/lib/item-photo";
import type { Item, Review } from "@/lib/types";

/**
 * Data Access Layer for listings: the one place pages read items from. The source is the
 * RentXPlay API (GET /items, /items/:slug, /items/:slug/availability); prices arrive in paise
 * and leave here in rupees, so pages and src/lib/pricing.ts keep working in rupees.
 *
 * Every read is a Next.js cached function ("use cache"), tagged so a change can refresh exactly
 * what it touched: after a booking or listing edit, a Server Action calls
 * `updateTag(itemTag(id))`. A new or re-listed item also needs `updateTag(ITEMS_TAG)`: getItem only
 * lets through slugs in the cached list of live items, which only ITEMS_TAG refreshes. Lives are short
 * ("minutes") because each item carries its booked days.
 *
 * Cached reads run outside any one request, so they send no visitor IP (`ip: null`); the API
 * counts them against this server, which the caching keeps well under its limits. Search is the
 * exception: its text is anyone's to vary, so it runs per request with the visitor's IP, and each
 * visitor uses up only their own rate limit (the per-item reads behind it stay cached).
 *
 * Known cost: search results (cards) don't carry the owner or booked days that ItemCard shows,
 * so each listed item is read in full (detail + availability, both cached). Fine for launch-sized
 * catalogues; when it isn't, the API's card should carry those fields and this file only changes.
 */

export const ITEMS_TAG = "items";
/** `id` is the item's slug, as in /items/[id]. */
export const itemTag = (id: string) => `item:${id}`;

/**
 * `next build` with no API_URL (CI): there is no API to read, so listings are empty and item
 * pages are 404s. Never in production, where a missing API_URL already stops the server.
 */
const BUILD_WITHOUT_API = process.env.NEXT_PHASE === "phase-production-build" && !process.env.API_URL;

/** Booked days are fetched this far ahead: as far as search and the booking panel accept dates. */
const AVAILABILITY_DAYS = 180;
const PAGE_SIZE = 50;
/** At most PAGE_SIZE × MAX_PAGES items per list; a runaway cursor can't loop forever. */
const MAX_PAGES = 20;
/** Slugs as the API makes them. Anything else is no item, and never reaches the API or the cache. */
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

// ── Reading the API's JSON ────────────────────────────────────────────────

type Json = Record<string, unknown>;

const badResponse = (what: string) => new ApiError(502, "BAD_RESPONSE", `The API sent an unexpected ${what}.`);
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (o: Json, key: string) => (typeof o[key] === "string" ? (o[key] as string) : null);
const num = (o: Json, key: string) => (typeof o[key] === "number" && Number.isFinite(o[key]) ? (o[key] as number) : null);
const rupees = (paise: number) => paise / 100;

const CONDITIONS: Record<string, Item["condition"]> = { like_new: "Like new", good: "Good", fair: "Fair" };

/**
 * The tag code printed on cards (GL-0421). The API has no such field yet, so it is derived from
 * the item's UUID: stable for an item, but not guaranteed unique. The API should own it.
 */
function tagCode(uuid: string) {
  const n = Number.parseInt(uuid.replace(/-/g, "").slice(0, 8), 16);
  return `GL-${String(Number.isNaN(n) ? 0 : n % 10_000).padStart(4, "0")}`;
}

/** Straight-line distance from the city centre to the area's centre; the "Nearest" sort without an area. */
function fromCentre(area: string) {
  const centre = AREA_CENTRES[area];
  return centre ? Math.round(distanceKm(CITY_CENTRE, centre) * 10) / 10 : null;
}

function parseReview(value: unknown): Review | null {
  if (!isObject(value)) return null;
  const rating = num(value, "rating");
  const createdAt = str(value, "createdAt");
  if (rating === null || createdAt === null) return null;
  return {
    author: str(value, "authorName")?.trim() || "A renter",
    rating: Math.min(5, Math.max(1, Math.round(rating))),
    text: str(value, "text") ?? "",
    date: createdAt.slice(0, 10),
  };
}

function parseRanges(data: unknown): Item["unavailable"] {
  if (!isObject(data) || !Array.isArray(data.unavailable)) throw badResponse("availability");
  return data.unavailable.flatMap((range) => {
    if (!isObject(range)) return [];
    const from = str(range, "from");
    const to = str(range, "to");
    return from && to ? [{ from, to }] : [];
  });
}

/**
 * Validates external item photo URLs before rendering them in <img> or fetching them server-side
 * in opengraph-image.tsx. Production accepts only https:// (plus optional MEDIA_ORIGIN allowlist).
 */
export function safeMediaUrl(raw: string | null): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const demo = localDemoIllustration(url.pathname);
  if (demo) return demo;
  const allowHttp = process.env.NODE_ENV !== "production";
  if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) return null;
  const mediaOrigin = process.env.MEDIA_ORIGIN?.trim();
  if (mediaOrigin) {
    try {
      if (url.origin !== new URL(mediaOrigin).origin) return null;
    } catch {
      return null;
    }
  }
  return url.toString();
}

/** GET /items/:slug plus its booked days, as the site's Item. Null for a category the site doesn't show. */
function parseItem(data: unknown, unavailable: Item["unavailable"]): Item | null {
  if (!isObject(data)) throw badResponse("item");
  const uuid = str(data, "id");
  const slug = str(data, "slug");
  const title = str(data, "title");
  const area = str(data, "area");
  const prices = isObject(data.pricesPaise) ? data.pricesPaise : null;
  const owner = isObject(data.owner) ? data.owner : null;
  const category = isObject(data.category) ? str(data.category, "slug") : null;
  const oneDay = prices && num(prices, "oneDay");
  const threePlus = prices && num(prices, "threePlus");
  const sevenPlus = prices && num(prices, "sevenPlus");
  const deposit = num(data, "depositPaise");
  if (!uuid || !slug || !title || !area || !owner || !category || oneDay == null || threePlus == null || sevenPlus == null || deposit === null) {
    throw badResponse("item");
  }
  if (!isCategorySlug(category)) {
    // The site has a fixed set of categories (icons, filters); a new one needs adding to src/lib/catalogue.ts.
    console.warn(`items: ${slug} is in category "${category}", which the site doesn't list yet`);
    return null;
  }
  const deliveryFee = num(data, "deliveryFeePaise");
  const photoUrl = safeMediaUrl(str(data, "coverPhotoUrl"));
  const parsedPhotos = Array.isArray(data.photos)
    ? data.photos.flatMap((entry) => {
        const url = isObject(entry) ? safeMediaUrl(str(entry, "url")) : null;
        return url ? [url] : [];
      })
    : [];
  const photos = parsedPhotos.length > 0 ? parsedPhotos : photoUrl ? [photoUrl] : [];
  return {
    id: slug,
    photoUrl,
    photos,
    code: tagCode(uuid),
    title,
    category,
    description: str(data, "description") ?? "",
    inTheBox: Array.isArray(data.inTheBox) ? data.inTheBox.filter((x): x is string => typeof x === "string") : [],
    condition: CONDITIONS[str(data, "condition") ?? ""] ?? "Good",
    prices: { oneDay: rupees(oneDay), threePlus: rupees(threePlus), sevenPlus: rupees(sevenPlus) },
    deposit: rupees(deposit),
    deliveryFee: deliveryFee === null ? null : rupees(deliveryFee),
    deliveryRadiusKm: num(data, "deliveryRadiusKm"),
    minDays: num(data, "minDays") ?? 1,
    maxDays: num(data, "maxDays") ?? 30,
    area,
    distanceKm: fromCentre(area),
    owner: {
      name: str(owner, "name")?.trim() || "GearLoop owner",
      rating: num(owner, "rating"),
      rentals: num(owner, "rentals") ?? 0,
      verified: owner.verified === true,
      replyHours: num(owner, "replyHours") ?? 24,
    },
    rating: num(data, "rating"),
    reviewCount: num(data, "reviewCount") ?? 0,
    popular: data.popular === true,
    unavailable,
    reviews: Array.isArray(data.reviews) ? data.reviews.flatMap((r) => parseReview(r) ?? []) : [],
  };
}

// ── Cached reads ──────────────────────────────────────────────────────────

/**
 * Slugs of the items GET /items returns for `query`, in the API's order, all pages up to MAX_PAGES.
 * `truncated`: more pages were left unread. `ip`: null for cached reads; undefined sends the visitor's.
 */
async function fetchSlugs(query: URLSearchParams, ip: null | undefined): Promise<{ slugs: string[]; truncated: boolean }> {
  const slugs: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams(query);
    params.set("limit", String(PAGE_SIZE));
    if (cursor) params.set("cursor", cursor);
    const data = await api(`/items?${params}`, { ip });
    if (!isObject(data) || !Array.isArray(data.data)) throw badResponse("item list");
    for (const card of data.data) {
      const slug = isObject(card) ? str(card, "slug") : null;
      if (slug && SLUG.test(slug)) slugs.push(slug);
    }
    cursor = typeof data.nextCursor === "string" ? data.nextCursor : null;
    if (!cursor) return { slugs, truncated: false };
  }
  console.warn(`items: stopped after ${MAX_PAGES * PAGE_SIZE} items; more are live (GET /items?${query})`);
  return { slugs, truncated: true };
}

/**
 * Every live item's slug, used to turn away unknown ids before they reach the per-item cache.
 * `truncated`: the catalogue is bigger than one list holds, so a slug missing here may still exist.
 */
async function liveSlugs(): Promise<{ slugs: string[]; truncated: boolean }> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ITEMS_TAG);
  return fetchSlugs(new URLSearchParams(), null);
}

async function itemBySlug(slug: string): Promise<Item | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ITEMS_TAG, itemTag(slug));
  const path = `/items/${encodeURIComponent(slug)}`;
  const today = todayInIndiaISO();
  try {
    const [detail, availability] = await Promise.all([
      api(path, { ip: null }),
      api(`${path}/availability?from=${today}&to=${addDays(today, AVAILABILITY_DAYS)}`, { ip: null }),
    ]);
    return parseItem(detail, parseRanges(availability));
  } catch (error) {
    // Paused or removed since the slug list was read.
    if (isApiError(error, "NOT_FOUND")) return null;
    throw error;
  }
}

/** One item the API can't serve (bad data, a 5xx) hides only itself, not the whole list. */
async function itemsBySlug(slugs: string[]): Promise<Item[]> {
  const items = await Promise.all(
    slugs.map((slug) =>
      itemBySlug(slug).catch((error: unknown) => {
        // Only API errors: anything else (e.g. Next.js ending a prerender) must reach Next.js.
        if (!(error instanceof ApiError)) throw error;
        console.error(`items: couldn't read ${slug}`, error);
        return null;
      }),
    ),
  );
  return items.filter((item): item is Item => item !== null);
}

/** All live listings, in the API's recommended order (popular first). */
export async function listItems(): Promise<Item[]> {
  if (BUILD_WITHOUT_API) return [];
  return itemsBySlug((await liveSlugs()).slugs);
}

/** Neighbourhoods that have at least one live item, in listing order. */
export async function listAreas(): Promise<string[]> {
  return [...new Set((await listItems()).map((item) => item.area))];
}

/** One listing, or null if it doesn't exist (removed or paused). */
export async function getItem(id: string): Promise<Item | null> {
  if (BUILD_WITHOUT_API || !SLUG.test(id)) return null;
  const live = await liveSlugs();
  if (!live.slugs.includes(id) && !live.truncated) return null;
  return itemBySlug(id);
}

/**
 * getItem for decoration and optional checks (the auth pegboard, the login reason, the report
 * form): null when the API can't answer, so the page around it still works.
 */
export async function getItemIfAvailable(id: string): Promise<Item | null> {
  try {
    return await getItem(id);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error(`items: couldn't read ${id}`, error);
    return null;
  }
}

/** Longest search text kept: longer text can't match a title anyway, and keeps cache keys bounded. */
const MAX_QUERY = 60;

/**
 * Search results for one set of filters. Per request, with the visitor's IP (see the top of this
 * file); read only inside <Suspense>. The query is normalised first (trimmed, lower case, single
 * spaces, capped) before it goes to the API. The API filters (text, category, area, delivery, price, dates and rental
 * length); "Nearest" is ordered here, by area centres, until the API's nearby search (FR-12).
 */
export async function searchItems(filters: SearchFilters): Promise<Item[]> {
  if (BUILD_WITHOUT_API) return [];
  const q = filters.q?.trim().toLowerCase().replace(/\s+/g, " ").slice(0, MAX_QUERY) || undefined;
  const category = filters.category && isCategorySlug(filters.category) ? filters.category : undefined;
  const items = await itemsBySlug(await searchSlugs({ ...filters, q, category, near: undefined }));
  if (filters.sort !== "distance") return items;
  const { near } = filters;
  const km = (item: Item) => (near ? areaDistanceKm(near, item.area) : null) ?? item.distanceKm ?? Number.POSITIVE_INFINITY;
  return items.toSorted((a, b) => km(a) - km(b));
}

async function searchSlugs(filters: SearchFilters): Promise<string[]> {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.category) query.set("category", filters.category);
  if (filters.area) query.set("area", filters.area);
  if (filters.delivery) query.set("delivery", "true");
  if (filters.maxPrice) query.set("maxPricePaise", String(Math.round(filters.maxPrice * 100)));
  if (filters.from && filters.to) {
    query.set("from", filters.from);
    query.set("to", filters.to);
  }
  if (filters.sort === "price" || filters.sort === "rating") query.set("sort", filters.sort);
  return (await fetchSlugs(query, undefined)).slugs;
}

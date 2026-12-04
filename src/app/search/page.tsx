import type { Metadata } from "next";
import Link from "next/link";
import { NearestSortLink } from "@/components/location/nearest-sort-link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ItemCard } from "@/components/items/item-card";
import { PricingPlainly } from "@/components/items/pricing-plainly";
import { HeroSearch } from "@/components/search/hero-search";
import { ClearSavedDatesLink, SearchSavedDatesPrompt } from "@/components/search/saved-dates-banner";
import { searchOptions } from "@/components/search/search-options";
import { cn } from "@/lib/cn";
import { addDays, todayInIndiaISO } from "@/lib/dates";
import { formatINR, formatShortDate } from "@/lib/format";
import { listAreas, listItems, searchItems } from "@/lib/data/items";
import { CATEGORY_SEARCH_NAME, clampDescription } from "@/lib/seo";
import { CITY, categories, categoryPath, type SearchFilters } from "@/lib/catalogue";
import { rentalDays } from "@/lib/pricing";

/**
 * Category and area pages ("Rent drones in Satellite, Ahmedabad") are landing pages worth indexing.
 * Text searches, dates, sort and price filters only make endless near-copies of them, so those
 * stay out of the index (still followed) and point their canonical at the clean page.
 */
export async function generateMetadata(props: PageProps<"/search">): Promise<Metadata> {
  const params = await props.searchParams;
  const category = categories.find((c) => c.slug === one(params.category));
  const area = (await listAreas()).find((a) => a === one(params.area));

  const what = category ? CATEGORY_SEARCH_NAME[category.slug] : "gadgets";
  const where = area ? `${area}, ${CITY}` : CITY;
  // Never the ?q text: it would let anyone write the title and share card of a GearLoop link.
  const title = `Rent ${what} in ${where}`;
  const description = clampDescription([
    `Rent ${what} from people near you in ${where}.`,
    "Pay by the day; your deposit comes back on return.",
    "Pick your dates to see what's free.",
  ]);

  const clean = new URLSearchParams();
  if (category) clean.set("category", category.slug);
  if (area) clean.set("area", area);
  // A category on its own has a landing page (/rent/<category>); that is the one to index.
  const canonical = category && !area ? categoryPath(category.slug) : clean.size ? `/search?${clean}` : "/search";
  const filtered = Object.keys(params).some((key) => key !== "category" && key !== "area");

  return {
    title,
    description,
    alternates: { canonical },
    // A page's openGraph replaces the inherited one, so the default share card is named here.
    openGraph: { title, description, url: canonical, images: "/opengraph-image" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

type Params = Record<string, string | string[] | undefined>;

const sorts = [
  { value: "recommended", label: "Recommended" },
  { value: "price", label: "Lowest price" },
  { value: "distance", label: "Nearest" },
  { value: "rating", label: "Top rated" },
] as const;

const priceCaps = [500, 800, 1200];
/** How far ahead a rental can be searched (about 6 months). */
const BOOKING_HORIZON_DAYS = 180;

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Builds /search?… keeping current params, with `changes` applied (undefined removes a key). */
function hrefWith(current: Params, changes: Record<string, string | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(current)) {
    const v = one(value);
    if (v) next.set(key, v);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) next.delete(key);
    else next.set(key, value);
  }
  const qs = next.toString();
  return qs ? `/search?${qs}` : "/search";
}

function Chip({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-pressed={active}
      className={cn(
        "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
        active
          ? "border-ink bg-ink text-paper"
          : "border-rule text-ink hover:border-ink",
      )}
    >
      {children}
    </Link>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const q = one(params.q);
  const category = one(params.category);
  const areas = await listAreas();
  // Only known areas count, so a hand-edited URL can't empty the page silently.
  const area = areas.find((a) => a === one(params.area));
  // The renter's own area (added by the "Nearest" link), used only to order results by distance.
  const near = areas.find((a) => a === one(params.near));
  const delivery = one(params.delivery) === "1";
  // Only the offered caps: any other number would just make a new cache entry for the same results.
  const maxPrice = priceCaps.find((cap) => cap === Number(one(params.max)));
  const sort: NonNullable<SearchFilters["sort"]> = sorts.find((s) => s.value === one(params.sort))?.value ?? "recommended";

  // Dates only count when both are present, in order and not in the past; otherwise they are ignored.
  const rawFrom = one(params.from);
  const rawTo = one(params.to);
  // Written as plain checks (not Boolean(...)) so TypeScript knows both dates are strings when inOrder is true.
  const inOrder = rawFrom !== undefined && rawTo !== undefined && rentalDays(rawFrom, rawTo) !== null;
  // "Today" must be read per request, never baked into a prerender.
  if (inOrder) await connection();
  const today = inOrder ? todayInIndiaISO() : "";
  const pastDates = inOrder && rawFrom < today;
  // Bookings open BOOKING_HORIZON_DAYS ahead; later dates are ignored (and can't flood the search cache).
  const tooFar = inOrder && !pastDates && rawTo > addDays(today, BOOKING_HORIZON_DAYS);
  const dates = inOrder && !pastDates && !tooFar ? { from: rawFrom, to: rawTo } : undefined;
  const badDates = Boolean(rawFrom && rawTo && !inOrder);
  const baseParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const v = one(value);
    if (v && key !== "from" && key !== "to") baseParams[key] = v;
  }

  const allItems = await listItems();
  const { suggestions, areaCounts } = searchOptions(allItems);
  const results = await searchItems({ q, category, area, near, delivery, maxPrice, sort, ...dates });
  // Items that match everything except the dates: booked then, or not rentable for that many days.
  const notFreeCount = dates ? (await searchItems({ q, category, area, delivery, maxPrice })).length - results.length : 0;

  return (
    <>
      {/* The same bar as the home page. Keyed by what was searched, so "Clear dates" or "Any area" resets it too. */}
      <HeroSearch
        key={[q, area, dates?.from, dates?.to].join("|")}
        suggestions={suggestions}
        categories={categories}
        areas={areaCounts}
        city={CITY}
        initial={{ query: q, area: area ?? null, dates }}
      />

      {tooFar && (
        <p role="alert" className="mt-3 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
          Bookings open up to 6 months ahead, so these results ignore your dates. Pick dates before{" "}
          {formatShortDate(addDays(today, BOOKING_HORIZON_DAYS + 1))}.
        </p>
      )}
      {pastDates && (
        <p role="alert" className="mt-3 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
          The pickup date has passed, so these results ignore your dates. Pick today or a later day.
        </p>
      )}
      {badDates && (
        <p role="alert" className="mt-3 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
          The return date must be after the pickup date, so these results ignore your dates.
        </p>
      )}
      {area && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-action-wash px-3 py-1 font-semibold text-action">In {area}</span>
          <Link href={hrefWith(params, { area: undefined })} className="font-semibold text-action hover:underline">
            Any area
          </Link>
        </p>
      )}
      {dates ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-ok-wash px-3 py-1 font-semibold text-ok-ink">
            Free <span className="font-mono">{formatShortDate(dates.from)}</span> to{" "}
            <span className="font-mono">{formatShortDate(dates.to)}</span>
          </span>
          <ClearSavedDatesLink
            href={hrefWith(params, { from: undefined, to: undefined })}
            className="font-semibold text-action hover:underline"
          >
            Clear dates
          </ClearSavedDatesLink>
        </p>
      ) : (
        <SearchSavedDatesPrompt baseParams={baseParams} />
      )}

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" aria-label="Category filter">
        <Chip href={hrefWith(params, { category: undefined })} active={!category}>
          All
        </Chip>
        {categories.map((c) => (
          <Chip key={c.slug} href={hrefWith(params, { category: c.slug })} active={category === c.slug}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2" aria-label="More filters">
        <Chip href={hrefWith(params, { delivery: delivery ? undefined : "1" })} active={delivery}>
          Delivery available
        </Chip>
        {priceCaps.map((cap) => (
          <Chip
            key={cap}
            href={hrefWith(params, { max: maxPrice === cap ? undefined : String(cap) })}
            active={maxPrice === cap}
          >
            Under {formatINR(cap)}/day
          </Chip>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft" aria-live="polite">
          {results.length} {results.length === 1 ? "item" : "items"} available
          {q ? ` for “${q}”` : ""}
          {notFreeCount > 0 ? `. ${notFreeCount} more ${notFreeCount === 1 ? "isn't" : "aren't"} free for your dates.` : ""}
        </p>
        <div className="flex flex-wrap gap-1 text-sm" aria-label="Sort">
          {sorts.map((s) => {
            const SortLink = s.value === "distance" ? NearestSortLink : Link;
            return (
              <SortLink
                key={s.value}
                href={hrefWith(params, { sort: s.value === "recommended" ? undefined : s.value })}
                scroll={false}
                aria-current={sort === s.value ? "true" : undefined}
                className={cn(
                  "rounded-full px-3 py-1",
                  sort === s.value ? "bg-plate font-semibold text-ink" : "text-ink-soft hover:text-ink",
                )}
              >
                {s.label}
              </SortLink>
            );
          })}
        </div>
      </div>

      {results.length > 0 ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((item, index) => (
            <ItemCard key={item.id} item={item} dates={dates} rememberDates={false} eager={index < 4} />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-card border border-dashed border-rule p-10 text-center">
          <p className="font-semibold">
            {notFreeCount > 0 && dates
              ? `Nothing that matches is free from ${formatShortDate(dates.from)} to ${formatShortDate(dates.to)}.`
              : "No items match."}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {notFreeCount > 0
              ? "Try moving your dates, or a longer or shorter rental."
              : "Try other words or remove a filter."}
          </p>
          <ClearSavedDatesLink href="/search" className="mt-4 inline-block text-sm font-semibold text-action hover:underline">
            Clear all filters
          </ClearSavedDatesLink>
        </div>
      )}

      {/* The rules for the category being browsed (or everything), not just the filtered results. */}
      <PricingPlainly items={allItems.filter((item) => !category || item.category === category)} />
    </>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading results">
      <div className="h-[184px] rounded-input bg-plate sm:h-16" />
      <div className="mt-4 h-9 w-2/3 rounded-full bg-plate" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-72 animate-pulse rounded-card bg-plate" />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="sr-only">Search results</h1>
      <Suspense fallback={<ResultsSkeleton />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

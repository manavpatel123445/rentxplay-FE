import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemCard } from "@/components/items/item-card";
import { PricingPlainly } from "@/components/items/pricing-plainly";
import { RenterQuestions } from "@/components/items/renter-questions";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { ArrowIcon } from "@/components/ui/icons";
import { CITY, categories, categoryPath, isCategorySlug } from "@/lib/catalogue";
import { listItems } from "@/lib/data/items";
import { renterFaqs } from "@/lib/faq";
import { formatINR } from "@/lib/format";
import { lowestDayRate } from "@/lib/pricing";
import { CATEGORY_SEARCH_NAME, clampDescription } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import type { CategorySlug, Item } from "@/lib/types";

/**
 * A landing page per category ("Rent cameras in Ahmedabad"), the page search engines should find
 * for that search. Everything on it comes from live listings: how many, from what price, in which
 * areas, how many deliver. Filters, dates and sorting stay on /search, which it links to.
 */

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

/** The category's live listings and the facts the page states about them. */
async function categoryFacts(slug: CategorySlug) {
  const items = (await listItems()).filter((item) => item.category === slug);
  const areaCounts = [...Map.groupBy(items, (item) => item.area)]
    .map(([area, inArea]) => ({ area, count: inArea.length }))
    .toSorted((a, b) => b.count - a.count || a.area.localeCompare(b.area));
  return {
    items,
    areaCounts,
    fromRate: lowestDayRate(items),
    delivers: items.filter((item) => item.deliveryFee !== null).length,
  };
}

export async function generateMetadata(props: PageProps<"/rent/[category]">): Promise<Metadata> {
  const { category } = await props.params;
  if (!isCategorySlug(category)) return {};
  const what = CATEGORY_SEARCH_NAME[category];
  const { items, fromRate, areaCounts } = await categoryFacts(category);
  const title = `Rent ${what} in ${CITY}`;
  const description = clampDescription(
    items.length && fromRate !== null
      ? [
          `${countOf(items.length, category)} to rent from people in ${areasPhrase(areaCounts.map((a) => a.area))}.`,
          `From ${formatINR(fromRate)} a day.`,
          "Your deposit comes back on return.",
        ]
      : [`Rent ${what} from people near you in ${CITY}.`, "Pay by the day; your deposit comes back on return."],
  );
  return {
    title,
    description,
    alternates: { canonical: categoryPath(category) },
    openGraph: { title, description, url: categoryPath(category), images: "/opengraph-image" },
  };
}

export default function RentCategoryPage(props: PageProps<"/rent/[category]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <Suspense fallback={<CategorySkeleton />}>
        <CategoryContent params={props.params} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!isCategorySlug(category)) notFound();
  const name = categories.find((c) => c.slug === category)?.name ?? category;
  const what = CATEGORY_SEARCH_NAME[category];
  const { items, areaCounts, fromRate, delivers } = await categoryFacts(category);
  const searchHref = `/search?category=${category}`;
  const others = categories.filter((c) => c.slug !== category);

  return (
    <>
      <JsonLd data={categoryJsonLd(category, name, items)} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        {" / "}
        <span aria-current="page">{name} in {CITY}</span>
      </nav>

      <header className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
        <div>
          <h1 className="type-condensed text-5xl leading-none font-extrabold md:text-6xl">
            Rent {what} in {CITY}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            {items.length > 0
              ? `${countOf(items.length, category)} from people in ${areasPhrase(areaCounts.map((a) => a.area))}. Pay by the day, collect from the owner or have it delivered, and get your deposit back on return.`
              : `Nobody in ${CITY} lends ${what} on GearLoop yet. Look through the other categories, or be the first to lend yours.`}
          </p>
        </div>

        {fromRate !== null && (
          // A rental ticket: the numbers that answer "how much, how many, can it come to me".
          <dl className="tag-h tag-outline">
            <div className="tag-h relative grid grid-cols-3 gap-2 bg-card py-4 pr-4 pl-10">
              <span className="tag-hole top-1/2 left-3.5 -translate-y-1/2" aria-hidden />
              <Fact label="From" value={formatINR(fromRate)} unit="a day" />
              <Fact label="Listed" value={String(items.length)} unit={items.length === 1 ? "item" : "items"} />
              <Fact label="Delivery" value={String(delivers)} unit={delivers === 1 ? "offers it" : "offer it"} />
            </div>
          </dl>
        )}
      </header>

      {items.length > 0 ? (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">Popular first. Pick your dates in search to see who&apos;s free.</p>
            <ButtonLink href={searchHref} variant="secondary" size="sm">
              Pick dates and filter
            </ButtonLink>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item, index) => (
              <ItemCard key={item.id} item={item} eager={index < 4} />
            ))}
          </div>
        </>
      ) : (
        <div className="mt-8 rounded-card border border-dashed border-rule p-10 text-center">
          <p className="font-semibold">No {what} listed yet.</p>
          <p className="mt-1 text-sm text-ink-soft">Own one you don&apos;t use every day? It could pay for itself.</p>
          <ButtonLink href="/lend" variant="secondary" size="sm" className="mt-4">
            Read the photo guide for lenders
          </ButtonLink>
        </div>
      )}

      <PricingPlainly items={items} />
      <RenterQuestions faqs={renterFaqs()} />

      <div className="mt-14 grid gap-10 border-t border-rule pt-10 md:grid-cols-2">
        {areaCounts.length > 0 && (
          <section aria-labelledby="by-area">
            <h2 id="by-area" className="type-semi text-2xl font-extrabold">
              {name} by area
            </h2>
            <ul className="mt-4 divide-y divide-dashed divide-rule">
              {areaCounts.map(({ area, count }) => (
                <li key={area}>
                  <Link
                    href={`${searchHref}&${new URLSearchParams({ area })}`}
                    className="group flex items-baseline justify-between gap-4 py-2.5"
                  >
                    <span className="font-semibold group-hover:underline">
                      {name} in {area}
                    </span>
                    <span className="type-price text-sm text-ink-soft">{count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="other-categories">
          <h2 id="other-categories" className="type-semi text-2xl font-extrabold">
            Also for rent in {CITY}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {others.map((c) => (
              <li key={c.slug}>
                <Link
                  href={categoryPath(c.slug)}
                  className="group inline-flex h-9 items-center gap-1 rounded-full border border-rule px-3.5 text-sm font-medium hover:border-ink"
                >
                  {c.name}
                  <ArrowIcon className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Fact({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd>
        <span className="type-price block truncate text-2xl">{value}</span>
        <span className="text-xs text-ink-soft">{unit}</span>
      </dd>
    </div>
  );
}

/** "1 camera", "6 cameras", "3 gaming consoles". */
function countOf(count: number, category: CategorySlug) {
  const plural = CATEGORY_SEARCH_NAME[category];
  return `${count} ${count === 1 ? (SINGULAR[category] ?? plural) : plural}`;
}

const SINGULAR: Partial<Record<CategorySlug, string>> = {
  cameras: "camera",
  gaming: "gaming console",
  drones: "drone",
  laptops: "laptop",
  phones: "phone",
  audio: "speaker or audio item",
  projectors: "projector",
};

/** "Satellite", "Satellite and Bopal", "Satellite, Bopal, Thaltej and 2 more areas". */
function areasPhrase(areas: string[]) {
  if (areas.length === 0) return CITY;
  if (areas.length === 1) return areas[0];
  if (areas.length <= 3) return `${areas.slice(0, -1).join(", ")} and ${areas.at(-1)}`;
  return `${areas.slice(0, 3).join(", ")} and ${areas.length - 3} more areas`;
}

function categoryJsonLd(category: CategorySlug, name: string, items: Item[]) {
  const url = `${SITE_URL}${categoryPath(category)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: `Rent ${CATEGORY_SEARCH_NAME[category]} in ${CITY}`,
        url,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: `${SITE_URL}/items/${item.id}`,
            name: item.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: `${name} in ${CITY}`, item: url },
        ],
      },
    ],
  };
}

function CategorySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading listings">
      <div className="h-4 w-40 rounded-card bg-plate" />
      <div className="mt-4 h-14 w-3/4 rounded-card bg-plate" />
      <div className="mt-4 h-6 w-1/2 rounded-card bg-plate" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-72 animate-pulse rounded-card bg-plate motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

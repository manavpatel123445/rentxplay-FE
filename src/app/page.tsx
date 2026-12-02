import type { Metadata } from "next";
import Link from "next/link";
import { CategoryTiles, type CategoryTile } from "@/components/home/category-tiles";
import { Hero } from "@/components/home/hero";
import { LoopSteps } from "@/components/home/loop-steps";
import { RenterReviews, type ReviewCard } from "@/components/home/renter-reviews";
import { ItemCard, ItemCardCompact } from "@/components/items/item-card";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { searchOptions } from "@/components/search/search-options";
import { ArrowIcon } from "@/components/ui/icons";
import { listItems } from "@/lib/data/items";
import { CITY, categories } from "@/lib/catalogue";
import { itemPhoto } from "@/lib/item-photo";
import { lowestDayRate } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";
import { JsonLd } from "@/components/seo/json-ld";

const steps = [
  { title: "Ask the owner", text: "Pick your dates and send a request. Nothing is charged yet." },
  {
    title: "Pay and collect",
    text: "When the owner says yes, pay the rent and a deposit within 30 minutes. Collect it, or have it delivered.",
  },
  {
    title: "Bring it back",
    text: "Return it on your last day. Once the owner checks it, your deposit is refunded within 24 hours.",
  },
];

// Same rules as the item page's "Before you book" (PRD FR-19 to 21). Change them together.
const safeguards = [
  {
    title: "Verified owners",
    text: "Owners confirm their ID before they lend. Look for the Verified owner mark on each item.",
  },
  {
    title: "Your deposit comes back",
    text: "It is held while you have the item, never spent. You get it back within 24 hours of the owner checking it.",
  },
  {
    title: "Cancel with a refund",
    text: "Full refund up to 2 days before pickup, half refund up to 1 day before. The deposit always comes back.",
  },
  {
    title: "If something breaks",
    text: "Either of you can report it within 48 hours of return, with photos. GearLoop decides how much of the deposit the owner keeps.",
  },
  {
    title: "Pay safely",
    text: "You pay through Razorpay by UPI or card, and only after the owner says yes. GearLoop never sees your card details.",
  },
  {
    title: "Spot something odd?",
    text: "Use Report this listing on any item page. Don't pay or share your number outside GearLoop.",
  },
];

export const metadata: Metadata = {
  title: { absolute: "GearLoop: rent cameras, consoles and drones in Ahmedabad" },
  description:
    "Rent cameras, PS5s, drones, laptops and more from people near you in Ahmedabad. Pay by the day; your deposit comes back on return.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", images: "/opengraph-image" },
};

/** The site and its search box for search engines (sitelinks search box), plus who runs it. */
const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "GearLoop",
      url: SITE_URL,
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Organization",
      name: "GearLoop",
      url: SITE_URL,
      areaServed: { "@type": "City", name: "Ahmedabad" },
    },
  ],
};

/** "in Satellite, Bodakdev, Bopal and 5 more areas of Ahmedabad", with fewer words for fewer areas. */
function areasPhrase(areas: string[]) {
  if (areas.length === 0) return `across ${CITY}`;
  if (areas.length <= 3) return `in ${areas.join(", ")}, ${CITY}`;
  return `in ${areas.slice(0, 3).join(", ")} and ${areas.length - 3} more areas of ${CITY}`;
}

/** Section spacing varies on purpose (64 / 96 / 128px from tablet up), so the page has a rhythm. */
export default async function HomePage() {
  const items = await listItems();
  const areas = [...new Set(items.map((item) => item.area))];
  const popular = items.filter((item) => item.popular);
  const { suggestions, areaCounts } = searchOptions(items);

  const tiles: CategoryTile[] = categories.flatMap((c) => {
    const inCategory = items.filter((item) => item.category === c.slug);
    const fromRate = lowestDayRate(inCategory);
    return fromRate === null ? [] : [{ slug: c.slug, name: c.name, fromRate, imageUrl: itemPhoto(inCategory[0]) }];
  });

  // Newest written reviews first, each linked to the item it is about.
  const reviews: ReviewCard[] = items
    .flatMap((item) => item.reviews.map((r) => ({ ...r, itemId: item.id, itemTitle: item.title })))
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  // Only rated items count towards the average. With no reviews yet, the section is left out.
  const rated = items.filter((item) => item.rating !== null && item.reviewCount > 0);
  const reviewTotal = rated.reduce((sum, item) => sum + item.reviewCount, 0);
  const averageRating = reviewTotal ? rated.reduce((sum, item) => sum + (item.rating ?? 0) * item.reviewCount, 0) / reviewTotal : null;

  return (
    <>
      <JsonLd data={siteJsonLd} />
      <Hero
        suggestions={suggestions}
        categories={categories}
        areas={areaCounts}
        city={CITY}
        areasLine={`Cameras, consoles, drones and more from owners ${areasPhrase(areas)}. Pay by the day.`}
      />

      <section aria-labelledby="browse" className="border-y border-rule bg-card">
        <div className="mx-auto max-w-6xl px-5 py-12 md:py-16">
          <h2 id="browse" className="type-semi text-3xl font-extrabold">
            Browse what people lend
          </h2>
          <CategoryTiles tiles={tiles} />
        </div>
      </section>

      <section aria-labelledby="popular" className="mx-auto max-w-6xl px-5 py-16 md:py-24">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="popular" className="type-semi text-3xl font-extrabold">
            Popular in {CITY} this week
          </h2>
          <Link
            href="/search"
            className="group -my-3 inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-action hover:underline"
          >
            See everything
            <ArrowIcon className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </Link>
        </div>
        {/* One lead item and three smaller tags beside it; stacked on phones. The title already says they're popular. */}
        <RevealGroup className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          {popular[0] && (
            <RevealItem className="grid">
              <ItemCard item={popular[0]} eager hidePopular feature />
            </RevealItem>
          )}
          <div className="grid gap-4">
            {popular.slice(1, 4).map((item) => (
              <RevealItem key={item.id} className="grid">
                <ItemCardCompact item={item} />
              </RevealItem>
            ))}
          </div>
        </RevealGroup>
      </section>

      {averageRating !== null && reviews.length > 0 && (
        <section aria-labelledby="reviews" className="border-t border-rule bg-card">
          <div className="mx-auto max-w-6xl px-5 py-20 md:py-32">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="reviews" className="type-semi text-3xl font-extrabold">
                What renters say
              </h2>
              <p className="text-sm text-ink-soft">
                <strong className="text-ink">{averageRating.toFixed(1)} ★</strong> average from {reviewTotal} reviews
              </p>
            </div>
            <RenterReviews reviews={reviews} />
          </div>
        </section>
      )}

      <section aria-labelledby="safety" className="mx-auto max-w-6xl px-5 py-12 md:py-16">
        <h2 id="safety" className="scroll-mt-24 type-semi text-3xl font-extrabold">
          Safe on both sides
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">What protects you before, during and after a rental.</p>
        {/* Numbered like the terms on the back of a rental ticket, not check bullets. */}
        <ol className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {safeguards.map((s, index) => (
            <li key={s.title} className="flex gap-3 border-t border-rule pt-4">
              <span aria-hidden className="type-price w-7 shrink-0 pt-0.5 text-sm text-ink-soft">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="how" className="bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-5 py-16 md:py-24">
          <h2 id="how" className="scroll-mt-24 type-semi text-3xl font-extrabold">
            How a rental loops back
          </h2>
          <LoopSteps steps={steps} caption="The item goes home, and so does your deposit." />
        </div>
      </section>
    </>
  );
}

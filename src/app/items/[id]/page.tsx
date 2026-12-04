import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ItemDistance } from "@/components/location/item-distance";
import { Suspense } from "react";
import { BookingPanel } from "@/components/items/booking-panel";
import { ItemImage } from "@/components/items/item-image";
import { ReviewTag } from "@/components/items/review-tag";
import { RenterQuestions } from "@/components/items/renter-questions";
import { ReportListing } from "@/components/items/report-listing";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";
import type { Item } from "@/lib/types";
import { firstName, formatINR, formatRating } from "@/lib/format";
import { renterFaqs } from "@/lib/faq";
import {
  DEPOSIT_REFUND_HOURS,
  DISPUTE_HOURS,
  FULL_REFUND_HOURS,
  HALF_REFUND_HOURS,
  dayRate,
  fitsRentalLength,
  lateFeePerDay,
  rentFor,
} from "@/lib/pricing";
import { getItem, listItems } from "@/lib/data/items";
import { CITY, categoryName, categoryPath } from "@/lib/catalogue";
import { clampDescription } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateStaticParams() {
  const items = await listItems();
  // At least one param is required. A build with no API (CI) has no items: this one renders a 404.
  return items.length ? items.map((item) => ({ id: item.id })) : [{ id: "ps5-2-controllers" }];
}

/**
 * Title, description and share card for each listing. Calling notFound() here, before the page
 * streams, gives crawlers a real 404 for removed items (the share image comes from opengraph-image.tsx).
 */
export async function generateMetadata(props: PageProps<"/items/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const item = await getItem(id);
  if (!item) notFound();

  const title = `Rent ${item.title}`;
  // Most useful facts first; clampDescription drops whole sentences to stay within ~160 characters.
  const description = clampDescription([
    `${item.title} for rent in ${item.area}, ${CITY}.`,
    `${formatINR(item.prices.oneDay)} a day, ${formatINR(item.prices.sevenPlus)} a day for 7+ days.`,
    `${formatINR(item.deposit)} refundable deposit.`,
    item.rating === null ? "New on GearLoop." : `Rated ${item.rating.toFixed(1)} from ${item.reviewCount} reviews.`,
  ]);
  return {
    title,
    description,
    alternates: { canonical: `/items/${item.id}` },
    openGraph: { title, description, url: `/items/${item.id}`, type: "website" },
  };
}

export default function ItemPage(props: PageProps<"/items/[id]">) {
  return (
    <Suspense fallback={<ItemSkeleton />}>
      <ItemContent params={props.params} />
    </Suspense>
  );
}

function ItemSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading item" className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <div className="h-4 w-40 rounded-card bg-plate" />
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="aspect-[16/10] w-full animate-pulse rounded-card bg-plate" />
        <div className="h-96 animate-pulse rounded-card bg-plate" />
      </div>
    </div>
  );
}

async function ItemContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getItem(id);
  if (!item) notFound();

  // Prices for each rental length, so renters see the saving without doing the maths.
  const lengths = [1, 3, 7]
    .filter((d) => fitsRentalLength(item, d))
    .map((days) => ({ days, rate: dayRate(item, days), total: rentFor(item, days) }));

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-24 md:pt-10 lg:pb-10">
      <JsonLd data={itemJsonLd(item)} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/" className="hover:text-ink">
          Home
        </Link>
        {" / "}
        <Link href={categoryPath(item.category)} className="hover:text-ink">
          {categoryName(item.category)} in {CITY}
        </Link>
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <ItemImage item={item} eager className="aspect-[4/3] w-full rounded-card" />

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {item.popular && <Badge tone="popular">Popular</Badge>}
            <Badge>{item.condition}</Badge>
            <Badge>{item.deliveryFee === null ? "Pickup only" : "Delivery available"}</Badge>
          </div>
          <h1 className="type-condensed mt-3 text-4xl font-extrabold leading-none md:text-5xl">{item.title}</h1>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div>
              <dt className="sr-only">Rating</dt>
              <dd>
                <strong>{formatRating(item.rating)}</strong>
                {item.reviewCount > 0 ? (
                  <span className="text-ink-soft"> from {item.reviewCount} reviews</span>
                ) : (
                  <span className="text-ink-soft"> listing, no reviews yet</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Owner and location</dt>
              <dd className="text-ink-soft">
                Lent by <span className="font-semibold text-ink">{firstName(item.owner.name)}</span> in {item.area}
                <ItemDistance area={item.area} afterComma fallbackKm={item.distanceKm ?? undefined} />
              </dd>
            </div>
            <div>
              <dt className="inline text-ink-soft">Tag </dt>
              <dd className="inline font-mono font-medium">{item.code}</dd>
            </div>
          </dl>

          <section aria-labelledby="pricing" className="mt-6">
            <h2 id="pricing" className="sr-only">
              Pricing
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {lengths.map((l) => (
                <div key={l.days} className="rounded-card border-2 border-ink p-3 text-center">
                  <p className="text-xs text-ink-soft">
                    {l.days} {l.days === 1 ? "day" : "days"}
                  </p>
                  <p className="type-price text-2xl">{formatINR(l.total)}</p>
                  <p className={l.rate < item.prices.oneDay ? "text-xs font-semibold text-ok-ink" : "text-xs text-ink-soft"}>
                    {formatINR(l.rate)} a day
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm">
              Plus a <strong>{formatINR(item.deposit)}</strong> deposit that comes back after you return it. Rent for{" "}
              {item.minDays} to {item.maxDays} days.
            </p>
          </section>

          <section aria-labelledby="about" className="mt-8">
            <h2 id="about" className="text-lg font-bold">
              About this item
            </h2>
            <p className="mt-2 text-ink-soft">{item.description}</p>
            <h3 className="mt-4 text-sm font-semibold">In the box</h3>
            <ul className="mt-2 grid gap-1 text-sm text-ink-soft sm:grid-cols-2">
              {item.inTheBox.map((thing) => (
                <li key={thing}>• {thing}</li>
              ))}
            </ul>
          </section>


          <section aria-labelledby="owner" className="mt-8 flex items-center gap-4 rounded-card border border-rule p-4">
            <div aria-hidden className="grid size-12 place-items-center rounded-full bg-tag text-lg font-bold text-ink">
              {item.owner.name.slice(0, 1)}
            </div>
            <div>
              <h2 id="owner" className="font-semibold">
                {item.owner.name}
                {item.owner.verified && (
                  <Badge tone="verified" className="ml-2 align-middle">
                    Verified
                  </Badge>
                )}
              </h2>
              <p className="text-sm text-ink-soft">
                {item.owner.rating === null
                  ? `New owner, ${item.owner.rentals} ${item.owner.rentals === 1 ? "rental" : "rentals"} so far.`
                  : `${item.owner.rating.toFixed(1)} ★ over ${item.owner.rentals} rentals.`}{" "}
                Usually replies within {item.owner.replyHours}{" "}
                {item.owner.replyHours === 1 ? "hour" : "hours"}. You get their phone number once you pay.
              </p>
            </div>
          </section>

          <section aria-labelledby="terms" className="mt-8">
            <h2 id="terms" className="text-lg font-bold">
              Before you book
            </h2>
            <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">Your deposit</dt>
                <dd className="mt-1 text-ink-soft">
                  {formatINR(item.deposit)} is held while you have the item, never spent. It comes back within{" "}
                  {DEPOSIT_REFUND_HOURS} hours of the owner checking the item, minus any late or damage costs.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Cancelling</dt>
                <dd className="mt-1 text-ink-soft">
                  Full refund more than {FULL_REFUND_HOURS} hours before pickup, half refund {HALF_REFUND_HOURS} to{" "}
                  {FULL_REFUND_HOURS} hours before. Your deposit always comes back.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Returning late</dt>
                <dd className="mt-1 text-ink-soft">
                  Each extra day costs {formatINR(lateFeePerDay(item))}, taken from the deposit.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">If something breaks</dt>
                <dd className="mt-1 text-ink-soft">
                  Either of you can report it within {DISPUTE_HOURS} hours of return, with photos. GearLoop decides how much of the
                  deposit the owner keeps.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Paying</dt>
                <dd className="mt-1 text-ink-soft">
                  Through Razorpay by UPI or card, and only after {item.owner.name} says yes. GearLoop never sees your card
                  details. Never pay an owner directly.
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="reviews" className="mt-8">
            <h2 id="reviews" className="text-lg font-bold">
              Reviews
            </h2>
            {item.reviews.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">No written reviews yet.</p>
            ) : (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {item.reviews.map((review) => (
                  <li key={review.author + review.date}>
                    <ReviewTag review={review} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* "Can I pay the owner directly?" is already answered under Paying above. */}
          <RenterQuestions faqs={renterFaqs(item).filter((faq) => faq.id !== "off-platform")} compact />

          <div className="mt-6">
            <ReportListing itemId={item.id} />
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          {/* The panel reads ?from&to from the URL, so it streams in behind its own boundary. */}
          <Suspense fallback={<div className="h-[640px] animate-pulse rounded-card bg-plate" />}>
            <ViewerBookingPanel item={item} />
          </Suspense>
        </aside>
      </div>

      {/* Phones and tablets: price and a jump to the calendar stay in reach. The tab bar is hidden here (TabBar). */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-rule bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
        <p>
          <span className="type-price text-2xl">{formatINR(item.prices.oneDay)}</span>
          <span className="text-sm text-ink-soft"> a day</span>
        </p>
        <ButtonLink href="#book">Pick dates</ButtonLink>
      </div>
    </div>
  );
}

/** Reads the session so the panel knows whether "Request" can go ahead or needs a log in first. */
async function ViewerBookingPanel({ item }: { item: Item }) {
  const user = await getSession();
  return <BookingPanel item={item} loggedIn={Boolean(user)} />;
}

/**
 * schema.org data for a listing: the item as a Product with its day rate, rating and reviews,
 * plus the breadcrumb trail. Lets search results show price and stars next to the link.
 */
function itemJsonLd(item: Item) {
  const url = `${SITE_URL}/items/${item.id}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name: item.title,
        description: item.description,
        sku: item.code,
        category: categoryName(item.category),
        image: `${url}/opengraph-image`,
        url,
        offers: {
          "@type": "Offer",
          url,
          price: item.prices.oneDay,
          priceCurrency: "INR",
          areaServed: { "@type": "City", name: CITY },
          // It's a rental: the price is per day.
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price: item.prices.oneDay,
            priceCurrency: "INR",
            unitCode: "DAY",
          },
        },
        ...(item.reviewCount > 0 && item.rating !== null && {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: item.rating,
            reviewCount: item.reviewCount,
            bestRating: 5,
          },
        }),
        review: item.reviews.map((r) => ({
          "@type": "Review",
          author: { "@type": "Person", name: r.author },
          datePublished: r.date,
          reviewBody: r.text,
          reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: `${categoryName(item.category)} in ${CITY}`,
            item: `${SITE_URL}${categoryPath(item.category)}`,
          },
          { "@type": "ListItem", position: 3, name: item.title, item: url },
        ],
      },
    ],
  };
}

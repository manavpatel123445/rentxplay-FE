import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ItemImage } from "@/components/items/item-image";
import { EarningsCalculator, type EarningsCategory } from "@/components/lend/earnings-calculator";
import { OwnerListings } from "@/components/lend/owner-listings";
import { ButtonLink } from "@/components/ui/button";
import { getSessionState } from "@/lib/auth/session";
import { categories } from "@/lib/catalogue";
import { getItem, listItems } from "@/lib/data/items";
import { rateGuides } from "@/lib/pricing";
import { listMyItems } from "@/lib/lend/items";
import { PHOTO_AVOID, PHOTO_COUNT, PHOTO_RULES, PHOTO_SHOTS } from "@/lib/photo-guide";

export const metadata: Metadata = {
  title: "Lend your gear in Ahmedabad",
  description:
    "Earn from cameras, consoles and gadgets you rarely use. Lend them to people near you in Ahmedabad, with a deposit protecting every rental.",
  alternates: { canonical: "/lend" },
  openGraph: { url: "/lend", images: "/opengraph-image" },
};

/**
 * Lend tab: streams the logged-in owner's listings (S14) and keeps the photo guide below so
 * guests and crawlers see how listing works.
 */
export default async function LendPage(props: PageProps<"/lend">) {
  const [example, items] = await Promise.all([getItem("sony-a7-iii-kit"), listItems()]);
  // Only categories with live listings: the estimate is always from real rates.
  const guides = rateGuides(items);
  const earningsCategories: EarningsCategory[] = categories.flatMap((c) =>
    guides[c.slug] ? [{ slug: c.slug, name: c.name, guide: guides[c.slug] }] : [],
  );

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="type-condensed text-5xl leading-display font-extrabold md:text-6xl">Lend your gear</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-soft">
            List cameras, consoles, drones or laptops you own. Every listing is checked before going live, and a
            refundable deposit protects each rental.
          </p>
        </div>
        <ButtonLink href="/lend/new" size="lg">
          List a new item
        </ButtonLink>
      </div>

      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading your listings" className="mt-8 h-36 animate-pulse rounded-card bg-plate" />
        }
      >
        <OwnerSection searchParams={props.searchParams} />
      </Suspense>

      {earningsCategories.length > 0 && <EarningsCalculator categories={earningsCategories} />}

      <div className="mt-14 grid gap-10 border-t border-rule pt-12 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-x-16 lg:gap-y-10">
        {example && (
          <figure className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <div className="relative rounded-card border border-rule bg-paper p-4">
              <ItemImage item={example} className="aspect-[4/3] w-full rounded-card" />
              <div
                aria-hidden
                className="tag-h absolute right-8 bottom-8 -rotate-6 bg-tag py-2 pr-4 pl-8 font-mono text-sm font-semibold"
              >
                <span className="tag-hole top-1/2 left-2.5 size-2.5 -translate-y-1/2" />
                {example.code}
              </div>
            </div>
            <figcaption className="mt-3 text-sm text-ink-soft">
              Overhead, on manila paper, in daylight, with the code <span className="font-mono">{example.code}</span> in
              the frame.
            </figcaption>
          </figure>
        )}

        <div className="lg:col-start-1">
          <h2 className="type-semi text-3xl font-extrabold">How to photograph your item</h2>
          <ol className="mt-6 max-w-xl">
            {PHOTO_RULES.map((rule, index) => (
              <li key={rule.title} className="flex gap-4 border-t border-rule py-5">
                <span aria-hidden className="type-price w-8 shrink-0 pt-0.5 text-lg text-ink-soft">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-semibold">{rule.title}</h3>
                  <p className="mt-1 text-ink-soft">{rule.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid max-w-xl gap-8 sm:grid-cols-[3fr_2fr]">
            <section aria-labelledby="shots">
              <h2 id="shots" className="font-semibold">
                Take {PHOTO_COUNT.min} to {PHOTO_COUNT.max} photos
              </h2>
              <ul className="mt-2 space-y-1.5 text-ink-soft">
                {PHOTO_SHOTS.map((shot) => (
                  <li key={shot} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" />
                    {shot}
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="avoid">
              <h2 id="avoid" className="font-semibold">
                Leave out
              </h2>
              <ul className="mt-2 space-y-1.5 text-ink-soft">
                {PHOTO_AVOID.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 h-0.5 w-2 shrink-0 bg-booked" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <ButtonLink href="/search" variant="secondary" className="mt-10">
            See how others list
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}

async function OwnerSection({ searchParams }: { searchParams: PageProps<"/lend">["searchParams"] }) {
  const [session, params] = await Promise.all([getSessionState(), searchParams]);
  if (session.status === "out") {
    return (
      <section aria-label="Start lending" className="mt-8 rounded-card border border-rule bg-card p-6">
        <p className="font-semibold">Ready to list an item?</p>
        <p className="mt-1 text-sm text-ink-soft">Log in or create an account to upload photos and manage your listings.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <ButtonLink href="/login?next=/lend/new" size="sm">
            Log in to list
          </ButtonLink>
          <ButtonLink href="/signup?next=/lend/new" variant="secondary" size="sm">
            Create account
          </ButtonLink>
        </div>
      </section>
    );
  }
  if (session.status === "unknown") {
    return (
      <p role="alert" className="mt-8 rounded-card bg-booked-wash px-4 py-3 text-sm font-medium text-booked-ink">
        We couldn&apos;t load your listings just now. Wait a moment, then reload the page.
      </p>
    );
  }

  const user = session.user;
  const { items, error } = await listMyItems();
  const created = params.created === "1";
  const saved = params.saved === "1";

  return (
    <section aria-labelledby="your-listings" className="mt-8 space-y-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="your-listings" className="type-semi text-2xl font-extrabold">
          Your listings
        </h2>
        <span className="font-mono text-xs text-ink-soft">{items.length} listed</span>
      </div>

      {!user.emailVerified && (
        <p className="rounded-card border border-tag bg-tag-wash px-4 py-3 text-sm">
          Verify your email on{" "}
          <Link href="/account" className="font-semibold text-action underline">
            your account page
          </Link>{" "}
          before publishing a listing.
        </p>
      )}
      {created && (
        <p role="status" className="rounded-card bg-ok-wash px-4 py-3 text-sm font-medium text-ok-ink">
          Listing submitted for review. We&apos;ll email you once it goes live.
        </p>
      )}
      {saved && (
        <p role="status" className="rounded-card bg-ok-wash px-4 py-3 text-sm font-medium text-ok-ink">
          Listing updated.
        </p>
      )}

      <OwnerListings items={items} loadError={error} />
    </section>
  );
}

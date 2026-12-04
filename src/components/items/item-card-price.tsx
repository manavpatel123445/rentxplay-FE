"use client";

import { useSavedDates } from "@/components/search/saved-dates";
import { cn } from "@/lib/cn";
import { formatINR, formatRating } from "@/lib/format";
import { bestTierOffer, fitsRentalLength, overlapsUnavailable, rentFor, rentalDays } from "@/lib/pricing";
import type { Item } from "@/lib/types";

type CardPriceItem = Pick<
  Item,
  "prices" | "minDays" | "maxDays" | "unavailable" | "rating" | "reviewCount" | "deliveryFee"
>;

/** Resolves whether a card should show a total for explicit search dates or free remembered dates. */
function activeDateTotal(
  item: CardPriceItem,
  dates: { from: string; to: string } | undefined,
  saved: { from: string; to: string } | null,
  rememberDates: boolean,
): { days: number; fromSaved: boolean } | null {
  if (dates) {
    const days = rentalDays(dates.from, dates.to);
    return days ? { days, fromSaved: false } : null;
  }
  if (!rememberDates || !saved) return null;
  const days = rentalDays(saved.from, saved.to);
  if (!days || !fitsRentalLength(item, days) || overlapsUnavailable(item, saved.from, saved.to)) return null;
  return { days, fromSaved: true };
}

/**
 * Perforated price stub for ItemCard: shows total for active/saved free dates, or the 1-day rate
 * plus the owner's lowest multi-day tier rate.
 */
export function ItemCardStub({
  item,
  dates,
  rememberDates = true,
  feature,
}: {
  item: CardPriceItem;
  dates?: { from: string; to: string };
  rememberDates?: boolean;
  feature?: boolean;
}) {
  const saved = useSavedDates();
  const active = activeDateTotal(item, dates, saved, rememberDates);
  const offer = bestTierOffer(item);

  return (
    <div className="perforated -mx-3 mt-auto px-4 py-3">
      <div className="flex items-baseline justify-between gap-2">
        {active ? (
          <p className="whitespace-nowrap">
            <span className="type-price text-3xl">{formatINR(rentFor(item, active.days))}</span>
            <span className="text-sm text-ink-soft">
              {" "}
              {active.fromSaved ? "for your" : "for"} {active.days} {active.days === 1 ? "day" : "days"}
            </span>
          </p>
        ) : (
          <p className="whitespace-nowrap">
            <span className={cn("type-price", feature ? "text-4xl" : "text-3xl")}>{formatINR(item.prices.oneDay)}</span>
            <span className="text-sm text-ink-soft"> a day</span>
          </p>
        )}
        <p className="shrink-0 text-sm">
          <span className="font-semibold">{formatRating(item.rating)}</span>
          {item.reviewCount > 0 && <span className="sr-only"> from {item.reviewCount} reviews</span>}
        </p>
      </div>
      {!active && offer && (
        <p className="mt-0.5 text-xs font-medium text-ok-ink">
          {formatINR(offer.rate)} a day for {offer.minDays}+ days
        </p>
      )}
      <p className="mt-1 text-sm text-ink-soft">
        {item.deliveryFee === null ? "Pickup only" : `Pickup, or delivery for ${formatINR(item.deliveryFee)}`}
      </p>
    </div>
  );
}

/** Price line for ItemCardCompact (handles both mobile inline and desktop stub layouts). */
export function ItemCompactPrice({
  item,
  layout,
}: {
  item: CardPriceItem;
  layout: "inline" | "stub";
}) {
  const saved = useSavedDates();
  const active = activeDateTotal(item, undefined, saved, true);
  const offer = bestTierOffer(item);

  const price = active ? (
    <>
      <span className="type-price text-2xl">{formatINR(rentFor(item, active.days))}</span>
      <span className="text-xs text-ink-soft">
        {" "}
        for your {active.days} {active.days === 1 ? "day" : "days"}
      </span>
    </>
  ) : (
    <>
      <span className="type-price text-2xl">{formatINR(item.prices.oneDay)}</span>
      <span className="text-xs text-ink-soft"> a day</span>
    </>
  );

  if (layout === "inline") {
    return (
      <p className="mt-1 whitespace-nowrap sm:hidden">
        {price}
        <span className="ml-3 text-sm font-semibold">{formatRating(item.rating)}</span>
      </p>
    );
  }

  return (
    <div className="hidden w-40 shrink-0 flex-col items-end justify-center border-l-2 border-dashed border-rule px-4 text-right sm:flex">
      <p className="whitespace-nowrap">{price}</p>
      {!active && offer && (
        <p className="mt-0.5 text-xs font-medium text-ok-ink">
          {formatINR(offer.rate)}/day {offer.minDays}+ days
        </p>
      )}
      <p className="mt-1 text-sm font-semibold">
        {formatRating(item.rating)}
        {item.reviewCount > 0 && <span className="sr-only"> from {item.reviewCount} reviews</span>}
      </p>
    </div>
  );
}

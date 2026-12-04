"use client";

import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { dayRate, fitsRentalLength, rateTierDays, rentFor, tierSavingPercent } from "@/lib/pricing";
import type { Item } from "@/lib/types";
import { useItemDates } from "./item-dates-context";

/**
 * Tiered pricing boxes on the item page: shows 1, 3 and 7-day totals, the percentage saved per day
 * on longer rentals, and highlights whichever tier the renter's current dates fall into.
 */
export function PricingTiers({ item }: { item: Item }) {
  const { selectedDays } = useItemDates();
  const activeTier = selectedDays ? rateTierDays(selectedDays) : null;

  const lengths = [1, 3, 7]
    .filter((d) => fitsRentalLength(item, d))
    .map((days) => {
      const rate = dayRate(item, days);
      return {
        days,
        rate,
        total: rentFor(item, days),
        saving: tierSavingPercent(item.prices.oneDay, rate),
      };
    });

  return (
    <section aria-labelledby="pricing" className="mt-6">
      <h2 id="pricing" className="sr-only">
        Pricing
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {lengths.map((l) => {
          const active = activeTier === l.days;
          return (
            <div
              key={l.days}
              className={cn(
                "flex flex-col justify-between rounded-card border-2 p-3 text-center transition-colors",
                activeTier === null
                  ? "border-ink"
                  : active
                    ? "border-action bg-action-wash"
                    : "border-rule",
              )}
            >
              <div>
                <p className="text-xs text-ink-soft">
                  {l.days} {l.days === 1 ? "day" : "days"}
                  {active && <span className="ml-1 font-semibold text-action">· Your dates</span>}
                </p>
                <p className="type-price mt-0.5 text-2xl">{formatINR(l.total)}</p>
              </div>
              <div className="mt-1">
                <p className={l.rate < item.prices.oneDay ? "text-xs font-semibold text-ok-ink" : "text-xs text-ink-soft"}>
                  {formatINR(l.rate)} a day
                </p>
                {l.saving > 0 && (
                  <p className="font-mono text-code font-semibold text-ok-ink">−{l.saving}% a day</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-sm">
        Plus a <strong>{formatINR(item.deposit)}</strong> deposit that comes back after you return it. Rent for{" "}
        {item.minDays} to {item.maxDays} days.
        {selectedDays !== null && activeTier !== null && (
          <span className="text-ink-soft">
            {" "}
            Your {selectedDays}-day rental uses the {activeTier === 1 ? "1-day" : `${activeTier}+ day`} rate.
          </span>
        )}
      </p>
    </section>
  );
}

"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { OWNER_COMMISSION_RATE, ownerEarnings, type RateGuide } from "@/lib/pricing";

export type EarningsCategory = { slug: string; name: string; guide: RateGuide };

const LENGTHS = [
  { key: "oneDay", days: 1, label: "A day at a time" },
  { key: "threePlus", days: 3, label: "3+ days" },
  { key: "sevenPlus", days: 7, label: "A week or more" },
] as const;
type LengthKey = (typeof LENGTHS)[number]["key"];

const MIN_DAYS = 1;
const MAX_DAYS = 20;

/**
 * "What could my gear earn?": pick a category, how many days a month it's out and how long people
 * usually keep it. Uses the typical (median) rate owners charge for that category on live listings,
 * minus GearLoop's commission. An estimate, and says so.
 */
export function EarningsCalculator({ categories }: { categories: EarningsCategory[] }) {
  const id = useId();
  const [slug, setSlug] = useState(categories[0]?.slug ?? "");
  const [daysOut, setDaysOut] = useState(8);
  const [length, setLength] = useState<LengthKey>("threePlus");

  const category = categories.find((c) => c.slug === slug) ?? categories[0];
  if (!category) return null;
  const rate = category.guide[length].typical;
  const monthly = ownerEarnings(rate * daysOut);
  const commission = Math.round(OWNER_COMMISSION_RATE * 100);

  return (
    <section aria-labelledby={`${id}-title`} className="mt-12 grid gap-8 rounded-card border border-rule bg-card p-5 md:p-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <h2 id={`${id}-title`} className="type-semi text-3xl font-extrabold">
          What could your gear earn?
        </h2>
        <p className="mt-2 text-ink-soft">Worked out from what owners charge on GearLoop right now.</p>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">What would you lend?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.slug}
                type="button"
                aria-pressed={c.slug === category.slug}
                onClick={() => setSlug(c.slug)}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  c.slug === category.slug ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6">
          <label htmlFor={`${id}-days`} className="flex items-baseline justify-between gap-4 text-sm font-semibold">
            Days a month it&apos;s rented out
            <span className="type-price text-lg">{daysOut}</span>
          </label>
          <input
            id={`${id}-days`}
            type="range"
            min={MIN_DAYS}
            max={MAX_DAYS}
            value={daysOut}
            onChange={(e) => setDaysOut(Number(e.target.value))}
            className="mt-2 w-full accent-action"
          />
          <p className="mt-1 flex justify-between font-mono text-xs text-ink-soft">
            <span>{MIN_DAYS} day</span>
            <span>{MAX_DAYS} days</span>
          </p>
        </div>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">People usually keep it</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LENGTHS.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={l.key === length}
                onClick={() => setLength(l.key)}
                className={cn(
                  "h-9 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  l.key === length ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink",
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {/* The answer as a payout slip. */}
      <div className="self-start rounded-card border border-rule bg-paper p-5" aria-live="polite">
        <p className="text-sm text-ink-soft">You could keep about</p>
        <p className="mt-1">
          <span className="type-price text-5xl">{formatINR(monthly)}</span>
          <span className="text-ink-soft"> a month</span>
        </p>
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Typical rate</dt>
            <dd className="type-price">{formatINR(rate)} a day</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Days out</dt>
            <dd className="type-price">× {daysOut}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">GearLoop commission</dt>
            <dd className="type-price">−{commission}%</dd>
          </div>
        </dl>
        <p className="perforated -mx-5 mt-4 px-5 pt-3 text-xs text-ink-soft">
          An estimate from the typical rate on {category.guide.count}{" "}
          {category.guide.count === 1 ? "listing" : "listings"} in {category.name.toLowerCase()}. You set your own rates,
          and the renter&apos;s deposit protects your item.
        </p>
      </div>
    </section>
  );
}

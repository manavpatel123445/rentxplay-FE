"use client";

import { useSavedDates } from "@/components/search/saved-dates";
import { formatShortDate } from "@/lib/format";
import { fitsRentalLength, overlapsUnavailable, rentalDays } from "@/lib/pricing";
import type { Item } from "@/lib/types";
import { ItemCardCompact } from "./item-card";

const SHOWN = 4;

/**
 * Below an item: other gear the renter could take instead. With remembered dates, only items free
 * for those dates and rentable for that long ("Also free 12 Dec to 15 Dec"), so a booked first
 * choice isn't a dead end. Without dates, similar items nearby. `candidates` come ordered: same
 * category first, then the nearest areas; this item is already left out.
 */
export function AlsoFree({ candidates, categoryName }: { candidates: Item[]; categoryName: string }) {
  const saved = useSavedDates();
  const days = saved ? rentalDays(saved.from, saved.to) : null;

  const shown =
    saved && days
      ? candidates.filter((item) => fitsRentalLength(item, days) && !overlapsUnavailable(item, saved.from, saved.to)).slice(0, SHOWN)
      : candidates.slice(0, SHOWN);
  if (shown.length === 0) return null;

  const title =
    saved && days ? `Also free ${formatShortDate(saved.from)} to ${formatShortDate(saved.to)}` : `More ${categoryName.toLowerCase()} and gear nearby`;

  return (
    <section aria-labelledby="also-free" className="mt-14 border-t border-rule pt-10">
      <h2 id="also-free" className="type-semi text-2xl font-extrabold">
        {title}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        {saved && days
          ? `Ready for your ${days} ${days === 1 ? "day" : "days"}, in case this one isn't.`
          : "Pick dates to see only what's free when you need it."}
      </p>
      <ul className="mt-5 grid gap-4 lg:grid-cols-2">
        {shown.map((item) => (
          <li key={item.id}>
            <ItemCardCompact item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

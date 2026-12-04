"use client";

import Link from "next/link";
import { useSavedDates, writeSavedDates } from "@/components/search/saved-dates";
import { CalendarIcon, CloseIcon } from "@/components/ui/icons";
import { formatShortDate } from "@/lib/format";
import { rentalDays } from "@/lib/pricing";

/**
 * Remembered rental dates in the desktop header, so the dates you picked in search or on an item
 * stay visible and one click away as you browse. Hidden on auth pages and narrow screens.
 */
export function HeaderDates() {
  const saved = useSavedDates();
  if (!saved) return null;
  const days = rentalDays(saved.from, saved.to);
  if (!days) return null;

  return (
    <div className="hidden items-center rounded-full border border-rule bg-card text-xs lg:inline-flex">
      <Link
        href={`/search?from=${saved.from}&to=${saved.to}`}
        aria-label={`Search items free from ${formatShortDate(saved.from)} to ${formatShortDate(saved.to)}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-full pr-2 pl-3 font-medium hover:text-action"
      >
        <CalendarIcon className="size-3.5 shrink-0 text-action" />
        <span className="font-mono whitespace-nowrap">
          {formatShortDate(saved.from)}–{formatShortDate(saved.to)}
        </span>
        <span className="whitespace-nowrap text-ink-soft">
          ({days} {days === 1 ? "day" : "days"})
        </span>
      </Link>
      <button
        type="button"
        onClick={() => writeSavedDates(null)}
        aria-label="Clear saved dates"
        className="mr-0.5 grid size-7 place-items-center rounded-full text-ink-soft hover:bg-plate hover:text-ink"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </div>
  );
}

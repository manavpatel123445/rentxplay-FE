"use client";

import { useEffect, useState } from "react";
import { useSavedDates } from "@/components/search/saved-dates";
import { cn } from "@/lib/cn";
import { addDays, localTodayISO } from "@/lib/dates";
import { formatShortDate } from "@/lib/format";
import { fitsRentalLength, nextFreeDate, overlapsUnavailable, rentalDays } from "@/lib/pricing";
import type { Item } from "@/lib/types";

/**
 * Availability line for cards without URL search dates: checks remembered device dates first
 * (if `rememberDates` is true), otherwise shows "Free today" or the next free day.
 */
export function AvailabilityNote({
  item,
  rememberDates = true,
  className,
}: {
  item: Pick<Item, "unavailable" | "minDays" | "maxDays">;
  rememberDates?: boolean;
  className?: string;
}) {
  const [today, setToday] = useState<string | null>(null);
  const saved = useSavedDates();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the client clock
    setToday(localTodayISO());
  }, []);

  const activeSaved = rememberDates ? saved : null;
  const savedDays = activeSaved ? rentalDays(activeSaved.from, activeSaved.to) : null;
  if (activeSaved && savedDays) {
    if (!fitsRentalLength(item, savedDays)) {
      const label = savedDays < item.minDays ? `Minimum ${item.minDays} days` : `Maximum ${item.maxDays} days`;
      return (
        <p className={cn("flex items-center gap-1.5 text-sm text-booked-ink", className)}>
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-booked" />
          {label}
        </p>
      );
    }
    if (overlapsUnavailable(item, activeSaved.from, activeSaved.to)) {
      return (
        <p className={cn("flex items-center gap-1.5 text-sm text-booked-ink", className)}>
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-booked" />
          Booked on your dates
        </p>
      );
    }
    return (
      <p className={cn("flex items-center gap-1.5 text-sm font-semibold text-ok-ink", className)}>
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-ok" />
        Free on your dates
      </p>
    );
  }

  if (!today) return <p aria-hidden className={cn("h-5", className)} />;

  const free = nextFreeDate(item, today);
  const label =
    free === today ? "Free today" : free === addDays(today, 1) ? "Free from tomorrow" : `Free from ${formatShortDate(free)}`;

  return (
    <p className={cn("flex items-center gap-1.5 text-sm", free === today ? "font-semibold text-ok-ink" : "text-ink-soft", className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", free === today ? "bg-ok" : "bg-booked")} />
      {label}
    </p>
  );
}

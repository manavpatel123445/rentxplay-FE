"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useSavedDates, writeSavedDates } from "@/components/search/saved-dates";
import { ButtonLink } from "@/components/ui/button";
import { formatShortDate } from "@/lib/format";
import { rentalDays } from "@/lib/pricing";

/**
 * Toolbar above category listings: shows remembered device dates when present so renters can
 * filter to free items in one click, or clear them.
 */
export function CategoryDatesBar({ searchHref }: { searchHref: string }) {
  const saved = useSavedDates();
  const days = saved ? rentalDays(saved.from, saved.to) : null;

  if (!saved || !days) {
    return (
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">Popular first. Pick your dates in search to see who&apos;s free.</p>
        <ButtonLink href={searchHref} variant="secondary" size="sm">
          Pick dates and filter
        </ButtonLink>
      </div>
    );
  }

  const withDates = `${searchHref}${searchHref.includes("?") ? "&" : "?"}from=${saved.from}&to=${saved.to}`;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-ok-wash px-3 py-1 font-semibold text-ok-ink">
          Your dates: <span className="font-mono">{formatShortDate(saved.from)}</span> to{" "}
          <span className="font-mono">{formatShortDate(saved.to)}</span> ({days} {days === 1 ? "day" : "days"})
        </span>
        <button
          type="button"
          onClick={() => writeSavedDates(null)}
          className="font-semibold text-action hover:underline"
        >
          Clear dates
        </button>
      </div>
      <ButtonLink href={withDates} variant="secondary" size="sm">
        See only free items
      </ButtonLink>
    </div>
  );
}

/** Shown on /search when the URL has no dates, offering one click to apply remembered dates. */
export function SearchSavedDatesPrompt({ baseParams }: { baseParams: Record<string, string> }) {
  const saved = useSavedDates();
  if (!saved) return null;
  const days = rentalDays(saved.from, saved.to);
  if (!days) return null;

  const params = new URLSearchParams(baseParams);
  params.set("from", saved.from);
  params.set("to", saved.to);

  return (
    <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink-soft">
        Remembered dates: <span className="font-mono font-semibold text-ink">{formatShortDate(saved.from)}</span> to{" "}
        <span className="font-mono font-semibold text-ink">{formatShortDate(saved.to)}</span>
      </span>
      <Link href={`/search?${params}`} className="font-semibold text-action hover:underline">
        Use these dates
      </Link>
      <button type="button" onClick={() => writeSavedDates(null)} className="text-ink-soft hover:text-ink hover:underline">
        Forget
      </button>
    </p>
  );
}

/** Link that also forgets saved device dates (for "Clear dates" and "Clear all filters"). */
export function ClearSavedDatesLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} onClick={() => writeSavedDates(null)} />;
}

"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { readSavedDates, writeSavedDates } from "@/components/search/saved-dates";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { localTodayISO } from "@/lib/dates";
import { formatINR, formatShortDate } from "@/lib/format";
import { fitsRentalLength, overlapsUnavailable, quote, rentalDays } from "@/lib/pricing";
import type { Handover, Item } from "@/lib/types";
import { useItemDates } from "./item-dates-context";
import { RangeCalendar, type Range } from "./range-calendar";

/** Dates carried over from search, kept only if they are valid and free for this item. */
function initialRange(item: Item, from: string | null, to: string | null, today: string) {
  const days = from && to ? rentalDays(from, to) : null;
  const ok =
    from && to && days && from >= today && fitsRentalLength(item, days) && !overlapsUnavailable(item, from, to);
  return { range: ok ? { from, to } : { from: null, to: null }, dropped: Boolean(from && to && !ok) };
}

/**
 * S03 booking panel, shaped as a handover slip: calendar, pickup or delivery, live total.
 * Logged out, the button sends people to log in and back here (?resume=1#book) with their dates and
 * handover kept; the panel then says so. Pressing it without dates says what to pick instead of doing nothing.
 */
export function BookingPanel({ item, loggedIn }: { item: Item; loggedIn: boolean }) {
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const { setSelectedDays } = useItemDates();
  const [checkoutSoon, setCheckoutSoon] = useState(false);
  const [today, setToday] = useState<string | null>(null);
  const [range, setRange] = useState<Range>({ from: null, to: null });
  const [dropped, setDropped] = useState<"search" | "saved" | null>(null);
  const [handover, setHandover] = useState<Handover>("pickup");
  /** Just came back from logging in to book. */
  const [resumed, setResumed] = useState(false);
  /** Why "Request" didn't go ahead, e.g. no return day yet. */
  const [nudge, setNudge] = useState<string | null>(null);

  // "Today" depends on the viewer's clock, so it is read after mount, never during prerender.
  useEffect(() => {
    const t = localTodayISO();
    const urlFrom = params.get("from");
    const urlTo = params.get("to");
    const hasUrl = Boolean(urlFrom && urlTo);
    const saved = hasUrl ? null : readSavedDates();
    const init = initialRange(item, urlFrom ?? saved?.from ?? null, urlTo ?? saved?.to ?? null, t);
    const initDays = init.range.from && init.range.to ? rentalDays(init.range.from, init.range.to) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the client clock and URL
    setToday(t);
    setRange(init.range);
    setDropped(init.dropped ? (hasUrl ? "search" : "saved") : null);
    setSelectedDays(initDays);
    if (params.get("handover") === "delivery" && item.deliveryFee !== null) setHandover("delivery");
    if (loggedIn && params.get("resume") === "1") {
      setResumed(true);
      // Read once, then drop it from the URL, so a refresh, bookmark or shared link doesn't repeat the note.
      const rest = new URLSearchParams(params.toString());
      rest.delete("resume");
      const qs = rest.toString();
      router.replace(qs ? `/items/${item.id}?${qs}` : `/items/${item.id}`, { scroll: false });
    }
  }, [item, params, loggedIn, router, setSelectedDays]);

  // The panel streams in after the page, so a #book link (back from logging in, or shared) lands
  // before it exists. Scroll to it once it is here.
  useEffect(() => {
    if (window.location.hash === "#book") document.getElementById("book")?.scrollIntoView({ block: "start" });
  }, []);

  const days = range.from && range.to ? rentalDays(range.from, range.to) : null;
  const q = days ? quote(item, days, handover) : null;
  const canDeliver = item.deliveryFee !== null;

  function request() {
    if (!range.from) {
      setNudge("Pick your pickup day in the calendar first.");
      return;
    }
    if (!range.to || !q) {
      setNudge(`Now pick your return day. You picked ${formatShortDate(range.from)} for pickup.`);
      return;
    }
    setNudge(null);
    if (!loggedIn) {
      const back = `/items/${item.id}?from=${range.from}&to=${range.to}&handover=${handover}&resume=1#book`;
      router.push(`/login?next=${encodeURIComponent(back)}`);
      return;
    }
    // TODO(S06): go to checkout once it exists.
    setCheckoutSoon(true);
  }

  return (
    <section id="book" aria-labelledby={`${id}-title`} className="tag-v tag-outline scroll-mt-24">
      <div className="tag-v relative bg-card px-5 pt-9 pb-5">
        <span className="tag-hole left-1/2 top-3 -translate-x-1/2" aria-hidden />
        <h2 id={`${id}-title`}>
          <span className="type-price text-3xl">{formatINR(item.prices.oneDay)}</span>
          <span className="text-sm text-ink-soft"> a day, less for longer rentals</span>
        </h2>

        {dropped && (
          <p role="alert" className="mt-3 rounded-card bg-tag-wash px-3 py-2 text-sm">
            {resumed
              ? "The dates you picked stopped being free while you were logging in. Pick new ones below."
              : dropped === "saved"
                ? "Your saved dates aren't free for this item. Pick new ones below."
                : "Your search dates aren't free for this item. Pick new ones below."}
          </p>
        )}
        {resumed && !dropped && q && (
          <p role="status" className="mt-3 rounded-card bg-ok-wash px-3 py-2 text-sm">
            <span className="font-semibold text-ok-ink">You&apos;re logged in.</span> Your dates and how you get it are
            kept. Check the total, then send your request.
          </p>
        )}

        <div className="mt-4">
          {today ? (
            <RangeCalendar
              today={today}
              value={range}
              onChange={(r) => {
                setRange(r);
                const nextDays = r.from && r.to ? rentalDays(r.from, r.to) : null;
                setSelectedDays(nextDays);
                if (r.from && r.to) writeSavedDates({ from: r.from, to: r.to });
                else if (!r.from && !r.to) writeSavedDates(null);
                setDropped(null);
                setCheckoutSoon(false);
                setResumed(false);
                setNudge(null);
              }}
              unavailable={item.unavailable}
              minDays={item.minDays}
              maxDays={item.maxDays}
            />
          ) : (
            <div className="h-80 animate-pulse rounded-card bg-plate" aria-label="Loading calendar" />
          )}
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">How you get it</legend>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-full bg-plate p-1">
            {(["pickup", "delivery"] as const).map((option) => {
              const disabled = option === "delivery" && !canDeliver;
              const selected = handover === option;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => {
                    setHandover(option);
                    setCheckoutSoon(false);
                  }}
                  className={cn(
                    "h-10 rounded-full text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:text-ink-soft/50",
                    selected ? "bg-ink font-semibold text-paper" : "text-ink-soft hover:text-ink",
                  )}
                >
                  {option === "pickup"
                    ? `Pick up in ${item.area}`
                    : canDeliver
                      ? `Delivery +${formatINR(item.deliveryFee ?? 0)}`
                      : "No delivery"}
                </button>
              );
            })}
          </div>
          {handover === "delivery" && item.deliveryRadiusKm !== null && (
            <p className="mt-1 text-xs text-ink-soft">Delivers within {item.deliveryRadiusKm} km of {item.area}.</p>
          )}
        </fieldset>

        <div className="perforated -mx-5 mt-5 min-h-24 px-5 pt-4" aria-live="polite">
          {!q && <p className="text-sm text-ink-soft">Pick your dates to see the total.</p>}
          {q && (
            <dl className="space-y-1.5 text-sm">
              <Row label={`${formatINR(q.rate)} × ${q.days} ${q.days === 1 ? "day" : "days"}`} value={formatINR(q.rent)} />
              <Row label="Service fee (10%)" value={formatINR(q.serviceFee)} />
              {q.deliveryFee > 0 && <Row label="Delivery" value={formatINR(q.deliveryFee)} />}
              <div className="flex justify-between">
                <dt className="text-ink-soft">Deposit</dt>
                <dd>
                  {formatINR(q.deposit)} <span className="text-xs font-semibold text-ok-ink">comes back</span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-rule pt-2 font-semibold">
                <dt>Total to pay</dt>
                <dd className="type-price text-2xl">{formatINR(q.total)}</dd>
              </div>
            </dl>
          )}
        </div>

        {nudge && (
          <p role="alert" className="mt-4 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
            {nudge}
          </p>
        )}
        <Button size="lg" className="mt-4 w-full" onClick={request}>
          {q && range.from && range.to
            ? `${loggedIn ? "Request" : "Log in to request"} ${formatShortDate(range.from)} to ${formatShortDate(range.to)}`
            : "Request booking"}
        </Button>
        {checkoutSoon && (
          <p role="status" className="mt-3 rounded-card bg-action-wash px-3 py-2 text-sm">
            Booking requests open in the next update. Your dates and total are ready for when they do.
          </p>
        )}
        <p className="mt-2 text-center text-xs text-ink-soft">
          Nothing is charged until {item.owner.name} says yes.
        </p>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

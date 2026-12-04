import { formatINR } from "@/lib/format";
import {
  DEPOSIT_REFUND_HOURS,
  FULL_REFUND_HOURS,
  HALF_REFUND_HOURS,
  LATE_FEE_MULTIPLIER,
  SERVICE_FEE_RATE,
  fitsRentalLength,
  quote,
  tierSavingPercent,
} from "@/lib/pricing";
import type { Item } from "@/lib/types";

/**
 * "Pricing, plainly": what a rental costs, what comes back and when, for the listings on the page.
 * Every number comes from src/lib/pricing.ts (the PRD rules) or from the listings themselves, so it
 * can't drift from what the booking panel charges. A worked receipt for the first listing makes it concrete.
 */
export function PricingPlainly({ items }: { items: Item[] }) {
  const example = items[0];
  const rows = pricingRows(items);
  return (
    <section aria-labelledby="pricing" className="mt-14 border-t border-rule pt-10">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 id="pricing" className="type-semi text-3xl font-extrabold">
            Pricing, plainly
          </h2>
          <p className="mt-2 text-ink-soft">What you pay, what comes back and when. The same rules for every owner.</p>
          {example && <ExampleReceipt item={example} />}
        </div>

        <dl className="divide-y divide-dashed divide-rule border-y border-rule">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 py-3.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="font-semibold">{row.label}</dt>
              <dd className="text-sm text-ink-soft">{row.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** One real booking worked through: rent, fee and deposit, and how much of it comes back. */
function ExampleReceipt({ item }: { item: Item }) {
  const days = fitsRentalLength(item, 3) ? 3 : item.minDays;
  const q = quote(item, days, "pickup");
  return (
    <figure className="mt-6 rounded-card border border-rule bg-card p-5">
      <figcaption className="text-sm">
        <span className="text-ink-soft">For example: </span>
        <span className="font-semibold">{item.title}</span>
        <span className="text-ink-soft">
          , {days} {days === 1 ? "day" : "days"}, collected from the owner
        </span>
      </figcaption>
      <dl className="mt-4 space-y-2 text-sm">
        <Line label={`Rent, ${days} × ${formatINR(q.rate)}`} value={q.rent} />
        <Line label={`Service fee, ${Math.round(SERVICE_FEE_RATE * 100)}%`} value={q.serviceFee} />
        <Line label="Deposit, comes back" value={q.deposit} />
      </dl>
      <div className="perforated -mx-5 mt-4 px-5 pt-3">
        <Line label="Paid when the owner accepts" value={q.total} strong />
        <p className="mt-1 text-sm font-medium text-ok-ink">
          {formatINR(q.deposit)} of it comes back after the return.
        </p>
      </div>
    </figure>
  );
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={strong ? "font-semibold" : "text-ink-soft"}>{label}</dt>
      <dd className={strong ? "type-price text-xl" : "type-price"}>{formatINR(value)}</dd>
    </div>
  );
}

/** "₹450" or "₹450 to ₹900". */
function range(values: number[]) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? formatINR(low) : `${formatINR(low)} to ${formatINR(high)}`;
}

function pricingRows(items: Item[]): { label: string; text: string }[] {
  const has = items.length > 0;
  const savings = items.map((item) => tierSavingPercent(item.prices.oneDay, item.prices.sevenPlus));
  const bestSaving = has ? Math.max(...savings) : 0;
  const delivering = items.filter((item) => item.deliveryFee !== null);
  const fees = delivering.map((item) => item.deliveryFee ?? 0);
  const sampleRate = 500;

  return [
    {
      label: "Daily rate",
      text: has
        ? `Each owner sets their own: ${range(items.map((i) => i.prices.oneDay))} for a single day here.`
        : "Each owner sets their own, shown on every listing.",
    },
    {
      label: "Longer rentals",
      text:
        "Every listing costs less a day from 3 days, and less again from 7 days." +
        (bestSaving > 0 ? ` Up to ${bestSaving}% less a day here when you rent for a week or more.` : ""),
    },
    {
      label: "Service fee",
      text: `${Math.round(SERVICE_FEE_RATE * 100)}% of the rent. It's in every total before you send a request, never added later.`,
    },
    {
      label: "Deposit",
      text:
        (has ? `${range(items.map((i) => i.deposit))}, set by the owner. ` : "Set by the owner. ") +
        `Held until they confirm the item came back fine, then back within ${DEPOSIT_REFUND_HOURS} hours. Never used to pay rent.`,
    },
    {
      label: "Delivery",
      text:
        delivering.length > 0
          ? `${delivering.length} of ${items.length} owners here deliver, for ${fees.every((fee) => fee === 0) ? "free" : range(fees)}. Collecting from the owner costs nothing.`
          : "Collect from the owner, at no cost. Some owners also deliver, for a fee shown on their listing.",
    },
    {
      label: "Running late",
      text: `${LATE_FEE_MULTIPLIER}× the 1-day rate for each extra day or part of one, taken from the deposit. A day late on a ${formatINR(sampleRate)}-a-day item costs ${formatINR(sampleRate * LATE_FEE_MULTIPLIER)}.`,
    },
    {
      label: "Cancelling",
      text: `More than ${FULL_REFUND_HOURS} hours before pickup: all your rent back. ${HALF_REFUND_HOURS} to ${FULL_REFUND_HOURS} hours: half. Under ${HALF_REFUND_HOURS} hours: none. Your deposit always comes back.`,
    },
  ];
}

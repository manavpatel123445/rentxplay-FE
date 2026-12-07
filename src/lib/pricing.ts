import { addDays } from "./dates";
import type { Handover, Item } from "./types";

/** PRD defaults. Keep in one place so the backend can mirror them. */
export const SERVICE_FEE_RATE = 0.1;
/** PRD late return: 1.5 × the day rate for each extra day or part day, taken from the deposit. */
export const LATE_FEE_MULTIPLIER = 1.5;

/**
 * PRD cancellation by the renter: rent back in full more than FULL_REFUND_HOURS before pickup,
 * half between HALF_REFUND_HOURS and FULL_REFUND_HOURS, none after that. The deposit always comes back.
 */
export const FULL_REFUND_HOURS = 48;
export const HALF_REFUND_HOURS = 24;
/** PRD deposit refund: within this many hours of the owner confirming the return's condition. */
export const DEPOSIT_REFUND_HOURS = 24;
/** PRD: the owner receives the rent minus this commission (the renter's service fee is separate). */
export const OWNER_COMMISSION_RATE = 0.05;

/** PRD: a rental is at most this many days long. */
export const MAX_RENTAL_DAYS = 30;
/** Bookings open this many days ahead (about 6 months). */
export const BOOKING_HORIZON_DAYS = 180;
/** PRD booking rules: the owner answers a request within this many hours, or it expires. */
export const REQUEST_EXPIRY_HOURS = 24;
/** An accepted booking must be paid within this many minutes, or the dates free up. */
export const PAYMENT_WINDOW_MINUTES = 30;
/** Pickup is at least this many hours after paying. */
export const PICKUP_LEAD_HOURS = 2;
/** Damage or missing parts: either side reports it within this many hours of the return. */
export const DISPUTE_HOURS = 48;
/** An owner who cancels after payment gets a strike; this many suspend their listings. */
export const OWNER_STRIKE_LIMIT = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Rental days = return date minus pickup date (PRD rule). Null if invalid. */
export function rentalDays(start: string, end: string): number | null {
  if (!start || !end) return null;
  const diff = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS;
  return Number.isFinite(diff) && diff >= 1 ? diff : null;
}

/** The cheapest per-day rate any of these items offers, at any rental length. Null for no items. */
export function lowestDayRate(items: Item[]): number | null {
  const rates = items.flatMap((item) => [item.prices.oneDay, item.prices.threePlus, item.prices.sevenPlus]);
  return rates.length ? Math.min(...rates) : null;
}

/** The per-day rate for a booking of `days` days. */
export function dayRate(item: Pick<Item, "prices">, days: number) {
  if (days >= 7) return item.prices.sevenPlus;
  if (days >= 3) return item.prices.threePlus;
  return item.prices.oneDay;
}

/** Rent for `days` days at the tier rate for that length (before the service fee). */
export function rentFor(item: Pick<Item, "prices">, days: number) {
  return dayRate(item, days) * days;
}

/** Which rate tier (1, 3 or 7 days) applies for a booking of `days` days. */
export function rateTierDays(days: number): 1 | 3 | 7 {
  if (days >= 7) return 7;
  if (days >= 3) return 3;
  return 1;
}

/** Whole-percent daily saving vs. the 1-day rate, or 0 if not cheaper. */
export function tierSavingPercent(oneDay: number, rate: number): number {
  if (oneDay <= 0 || rate >= oneDay) return 0;
  return Math.round((1 - rate / oneDay) * 100);
}

/** Lowest multi-day rate this item offers within its allowed rental length, if cheaper than 1 day. */
export function bestTierOffer(
  item: Pick<Item, "prices" | "minDays" | "maxDays">,
): { minDays: 3 | 7; rate: number; savingPercent: number } | null {
  for (const tier of [
    { minDays: 7 as const, rate: item.prices.sevenPlus },
    { minDays: 3 as const, rate: item.prices.threePlus },
  ]) {
    const savingPercent = tierSavingPercent(item.prices.oneDay, tier.rate);
    if (savingPercent > 0 && item.minDays <= tier.minDays && item.maxDays >= tier.minDays) {
      return { minDays: tier.minDays, rate: tier.rate, savingPercent };
    }
  }
  return null;
}

/** Charged per extra day when an item comes back late. Based on the 1-day rate. */
export function lateFeePerDay(item: Item) {
  return Math.round(item.prices.oneDay * LATE_FEE_MULTIPLIER);
}

/** True if the item can be rented for this many days (owner's minimum and maximum). */
export function fitsRentalLength(item: Pick<Item, "minDays" | "maxDays">, days: number) {
  return days >= item.minDays && days <= item.maxDays;
}

export type Quote = {
  days: number;
  rate: number;
  rent: number;
  serviceFee: number;
  deliveryFee: number;
  deposit: number;
  total: number;
};

export function quote(item: Item, days: number, handover: Handover): Quote {
  const rate = dayRate(item, days);
  const rent = rentFor(item, days);
  const serviceFee = Math.round(rent * SERVICE_FEE_RATE);
  const deliveryFee = handover === "delivery" ? (item.deliveryFee ?? 0) : 0;
  return {
    days,
    rate,
    rent,
    serviceFee,
    deliveryFee,
    deposit: item.deposit,
    total: rent + serviceFee + deliveryFee + item.deposit,
  };
}

/** True if [start, end) overlaps any unavailable range of the item. */
export function overlapsUnavailable(item: Pick<Item, "unavailable">, start: string, end: string) {
  return item.unavailable.some((r) => start <= r.to && end > r.from);
}

/**
 * First day on or after `today` that falls in no unavailable range (ranges are inclusive).
 * Returns `today` when the item is free now.
 */
export function nextFreeDate(item: Pick<Item, "unavailable">, today: string) {
  let day = today;
  for (;;) {
    const blocking = item.unavailable.find((r) => r.from <= day && day <= r.to);
    if (!blocking) return day;
    day = addDays(blocking.to, 1);
  }
}

/** What the owner keeps from `rent` after GearLoop's commission. */
export function ownerEarnings(rent: number) {
  return Math.round(rent * (1 - OWNER_COMMISSION_RATE));
}

export type RateRange = { low: number; typical: number; high: number };

/** Lowest, median ("typical") and highest of some rates, or null for none. */
export function rateRange(rates: number[]): RateRange | null {
  if (rates.length === 0) return null;
  const sorted = rates.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const typical = sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  return { low: sorted[0], typical, high: sorted[sorted.length - 1] };
}

/** What owners charge in one category: how many listings, and the range at each rate tier (rupees). */
export type RateGuide = { count: number; oneDay: RateRange; threePlus: RateRange; sevenPlus: RateRange };

/** Rate guides per category slug, from live listings. Categories with no listings are left out. */
export function rateGuides(items: Pick<Item, "category" | "prices">[]): Record<string, RateGuide> {
  const guides: Record<string, RateGuide> = {};
  for (const [slug, inCategory] of Map.groupBy(items, (item) => item.category)) {
    const oneDay = rateRange(inCategory.map((i) => i.prices.oneDay));
    const threePlus = rateRange(inCategory.map((i) => i.prices.threePlus));
    const sevenPlus = rateRange(inCategory.map((i) => i.prices.sevenPlus));
    if (oneDay && threePlus && sevenPlus) guides[slug] = { count: inCategory.length, oneDay, threePlus, sevenPlus };
  }
  return guides;
}

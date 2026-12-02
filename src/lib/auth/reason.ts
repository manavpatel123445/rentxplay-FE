import { getItemIfAvailable } from "@/lib/data/items";
import { todayInIndiaISO } from "@/lib/dates";
import { fitsRentalLength, overlapsUnavailable, rentalDays } from "@/lib/pricing";

/** Why someone was sent to log in, so the page can say so. Read from the ?next path they return to. */
export type LoginReason =
  | { kind: "booking"; itemTitle: string; dates?: { from: string; to: string } }
  | { kind: "page"; what: string };

const pages: { prefix: string; what: string }[] = [
  { prefix: "/account", what: "your account" },
  { prefix: "/bookings", what: "your bookings" },
];

/** `next` must already have passed `safeNext`. Unknown paths give no reason, and the page stays plain. */
export async function loginReason(next: string): Promise<LoginReason | null> {
  const url = new URL(next, "http://gearloop.invalid");
  const itemMatch = /^\/items\/([^/]+)$/.exec(url.pathname);
  if (itemMatch) {
    let id: string;
    try {
      id = decodeURIComponent(itemMatch[1]);
    } catch {
      // A malformed %-escape (e.g. "/items/%E0") is no item: show the plain page, don't crash it.
      return null;
    }
    // Optional: without the API, the page just doesn't say which item.
    const item = await getItemIfAvailable(id);
    if (!item) return null;
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const days = from && to ? rentalDays(from, to) : null;
    // Only promise dates the booking panel will keep: not past, the right length, not booked.
    const bookable =
      from && to && days && from >= todayInIndiaISO() && fitsRentalLength(item, days) && !overlapsUnavailable(item, from, to);
    const dates = bookable ? { from, to } : undefined;
    return { kind: "booking", itemTitle: item.title, dates };
  }
  const page = pages.find((p) => url.pathname === p.prefix || url.pathname.startsWith(`${p.prefix}/`));
  return page ? { kind: "page", what: page.what } : null;
}

import { getItem } from "@/lib/mock-data";
import { rentalDays } from "@/lib/pricing";

/** Why someone was sent to log in, so the page can say so. Read from the ?next path they return to. */
export type LoginReason =
  | { kind: "booking"; itemTitle: string; dates?: { from: string; to: string } }
  | { kind: "page"; what: string };

const pages: { prefix: string; what: string }[] = [
  { prefix: "/account", what: "your account" },
  { prefix: "/bookings", what: "your bookings" },
];

/** `next` must already have passed `safeNext`. Unknown paths give no reason, and the page stays plain. */
export function loginReason(next: string): LoginReason | null {
  const url = new URL(next, "http://gearloop.invalid");
  const itemMatch = /^\/items\/([^/]+)$/.exec(url.pathname);
  if (itemMatch) {
    const item = getItem(decodeURIComponent(itemMatch[1]));
    if (!item) return null;
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const dates = from && to && rentalDays(from, to) ? { from, to } : undefined;
    return { kind: "booking", itemTitle: item.title, dates };
  }
  const page = pages.find((p) => url.pathname === p.prefix || url.pathname.startsWith(`${p.prefix}/`));
  return page ? { kind: "page", what: page.what } : null;
}

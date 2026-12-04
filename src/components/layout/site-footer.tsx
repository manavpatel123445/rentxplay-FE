import Link from "next/link";
import { CITY, categories, categoryPath } from "@/lib/catalogue";
import { CATEGORY_SEARCH_NAME } from "@/lib/seo";

const columns = [
  {
    title: `Rent in ${CITY}`,
    links: categories.map((c) => ({
      href: categoryPath(c.slug),
      label: `Rent ${CATEGORY_SEARCH_NAME[c.slug]} in ${CITY}`,
    })),
  },
  {
    title: "Renting",
    links: [
      { href: "/search", label: "Find gear" },
      { href: "/#how", label: "How renting works" },
      { href: "/#safety", label: "Deposits, refunds and damage" },
    ],
  },
  {
    title: "Lending",
    links: [{ href: "/lend", label: "Lend your gear" }],
  },
  {
    title: "Your account",
    links: [
      { href: "/bookings", label: "Bookings" },
      { href: "/account", label: "Account" },
    ],
  },
  {
    title: "GearLoop",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy Policy" },
    ],
  },
];

/**
 * Site footer: where people look for the rules before paying a deposit to a stranger, plus links
 * to every category landing page in Ahmedabad.
 * TODO(S-help): link Help and Contact once those pages exist. The privacy policy must stay linked
 * from every page (Google's OAuth brand verification checks the home page for it).
 */
export function SiteFooter() {
  return (
    // Bottom padding keeps the phone tab bar (or the item page's price bar) off the footer.
    <footer className="border-t border-rule bg-card pb-20 md:pb-0">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-10 md:grid-cols-3 lg:grid-cols-[1.2fr_1.45fr_1fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <p className="type-condensed text-2xl font-extrabold tracking-tight">GearLoop</p>
          <p className="mt-2 max-w-xs text-sm text-ink-soft">
            Rent cameras, consoles, drones and more from verified owners in Ahmedabad.
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-sm font-semibold">{column.title}</h2>
            <ul className="mt-2">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center py-1 text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline md:min-h-8"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-rule">
        <p className="mx-auto max-w-6xl px-5 py-4 text-xs text-ink-soft">
          © 2026 GearLoop. This is a demo: owners are fictional and payments run in Razorpay test mode.
        </p>
      </div>
    </footer>
  );
}

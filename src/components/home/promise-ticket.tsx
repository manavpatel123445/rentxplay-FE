import { cn } from "@/lib/cn";

/**
 * The renter's promises as one printed ticket: a stub on the left, a perforated edge with punched
 * notches, and receipt-style rows. Replaces the old row of check bullets under the hero search.
 * Same rules as "Safe on both sides" and the item page's "Before you book": change them together.
 */
const rows = [
  { label: "Pay", text: "only after the owner says yes" },
  { label: "Deposit", text: "back once the owner checks the item" },
  { label: "Owner", text: "rating and ID check shown before you book" },
];

export function PromiseTicket() {
  return (
    <div className="relative mt-6 flex max-w-xl overflow-hidden rounded-card border border-rule bg-card">
      <p className="flex w-[5.75rem] shrink-0 flex-col justify-center px-3 py-3 sm:w-24">
        <span className="type-condensed text-base leading-none font-extrabold sm:text-lg">GearLoop</span>
        <span className="mt-1 font-mono text-[11px] text-ink-soft">Renter&apos;s copy</span>
      </p>

      {/* Perforation, with a half-punched notch at each end. */}
      <div aria-hidden className="relative w-0 border-l-2 border-dashed border-rule">
        <span className="absolute -top-2 -left-[9px] size-4 rounded-full border border-rule bg-paper" />
        <span className="absolute -bottom-2 -left-[9px] size-4 rounded-full border border-rule bg-paper" />
      </div>

      <ul className="min-w-0 flex-1 px-4 py-2 text-sm" aria-label="What GearLoop promises renters">
        {rows.map((row, index) => (
          <li
            key={row.label}
            className={cn("flex flex-col py-1.5 sm:flex-row sm:gap-3", index > 0 && "border-t border-dashed border-rule")}
          >
            <span className="shrink-0 font-mono text-xs leading-5 font-semibold sm:w-16">{row.label}</span>
            <span className="text-ink-soft">{row.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

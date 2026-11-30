import Link from "next/link";
import { ReturnedStamp, ReviewTag } from "@/components/items/review-tag";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { formatShortDate } from "@/lib/format";
import type { Review } from "@/lib/types";

export type ReviewCard = Review & { itemId: string; itemTitle: string };

/**
 * Renter reviews: the newest one as a large quote, the next three as a strip of small tags
 * (a swipeable row on phones). Each is tied to the item rented.
 */
export function RenterReviews({ reviews }: { reviews: ReviewCard[] }) {
  const [lead, ...rest] = reviews;
  if (!lead) return null;

  return (
    <>
      <figure className="mt-10 max-w-4xl">
        <p className="text-lg" aria-label={`${lead.rating} out of 5 stars`}>
          <span aria-hidden>{"★".repeat(lead.rating)}</span>
          <span aria-hidden className="text-ink-soft">
            {"☆".repeat(5 - lead.rating)}
          </span>
        </p>
        <blockquote className="type-semi mt-3 text-[clamp(1.875rem,4.5vw,3.25rem)] leading-[1.05] font-extrabold">
          “{lead.text}”
        </blockquote>
        <figcaption className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <span>
            <span className="font-semibold">{lead.author}</span>
            <span className="text-ink-soft"> rented </span>
            <Link href={`/items/${lead.itemId}`} className="font-semibold text-action hover:underline">
              {lead.itemTitle}
            </Link>
            <span className="ml-2 font-mono text-sm text-ink-soft">{formatShortDate(lead.date)}</span>
          </span>
          <ReturnedStamp days={lead.rentalDays} />
        </figcaption>
      </figure>

      {rest.length > 0 && (
        <RevealGroup
          list
          className="-mx-5 mt-12 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0"
        >
          {rest.slice(0, 3).map((review) => (
            <RevealItem list key={review.author + review.date} className="grid w-[80%] shrink-0 snap-start md:w-auto">
              <ReviewTag review={review} item={{ id: review.itemId, title: review.itemTitle }} />
            </RevealItem>
          ))}
        </RevealGroup>
      )}
    </>
  );
}

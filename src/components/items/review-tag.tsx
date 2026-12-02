import Link from "next/link";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import type { Review } from "@/lib/types";

/**
 * A renter review as a small rental tag: hole at the top, the stars and the words, then a
 * perforated stub with who wrote it and a "Returned in X days" stamp. Pass `item` where the page doesn't
 * already say which item the review is about (the home page).
 */
export function ReviewTag({
  review,
  item,
  className,
}: {
  review: Review;
  item?: { id: string; title: string };
  className?: string;
}) {
  return (
    <figure className={cn("tag-v tag-outline relative h-full", className)}>
      <div className="tag-v relative flex h-full flex-col bg-card px-4 pt-8 pb-3">
        <span
          className="tag-hole top-3 left-1/2 -translate-x-1/2"
          aria-hidden
        />
        <p aria-label={`${review.rating} out of 5 stars`}>
          <span aria-hidden>{"★".repeat(review.rating)}</span>
          <span aria-hidden className="text-ink-soft">
            {"☆".repeat(5 - review.rating)}
          </span>
        </p>
        <blockquote className="mt-3 flex-1 leading-snug">
          {review.text}
        </blockquote>
        <figcaption className="perforated -mx-4 mt-4 flex items-end justify-between gap-3 px-4 pt-3 text-sm">
          <span className="min-w-0">
            <span className="font-semibold">{review.author}</span>
            {item && (
              <>
                <span className="text-ink-soft"> rented </span>
                <Link
                  href={`/items/${item.id}`}
                  className="font-semibold text-action hover:underline"
                >
                  {item.title}
                </Link>
              </>
            )}
            <span className="block font-mono text-xs text-ink-soft">
              {formatShortDate(review.date)}
            </span>
          </span>
          <ReturnedStamp days={review.rentalDays} className="mb-0.5" />
        </figcaption>
      </div>
    </figure>
  );
}

/** Inked like a rubber stamp on a returned ticket. Green: it came back, and so did the deposit. */
export function ReturnedStamp({
  days,
  className,
}: {
  /** Not known for every review (the API doesn't send it yet): no stamp then. */
  days?: number;
  className?: string;
}) {
  if (days === undefined) return null;
  return (
    <span
      className={cn(
        "inline-block shrink-0 -rotate-6 rounded-card border-2 border-ok px-1.5 py-1 font-mono text-code leading-none font-semibold whitespace-nowrap text-ok-ink",
        className,
      )}
    >
      Returned in {days} {days === 1 ? "day" : "days"}
    </span>
  );
}

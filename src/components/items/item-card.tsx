import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { CheckIcon } from "@/components/ui/icons";
import { firstName, formatINR, formatRating } from "@/lib/format";
import { rentFor, rentalDays } from "@/lib/pricing";
import type { Item } from "@/lib/types";
import { ItemDistance } from "@/components/location/item-distance";
import { AvailabilityNote } from "./availability-note";
import { ItemImage } from "./item-image";

/**
 * An item as a rental tag: hole at the top, perforated stub with the price.
 * With dates, the stub shows the rent for those dates and the link carries them to the item page.
 */
export function ItemCard({
  item,
  dates,
  eager,
  hidePopular,
  feature,
}: {
  item: Item;
  dates?: { from: string; to: string };
  /** Load the image straight away: set for cards in the first row. */
  eager?: boolean;
  /** Leave out the "Popular" badge where the section already says so. */
  hidePopular?: boolean;
  /** The lead card of a section: bigger title and price, and the picture grows to fill a tall slot. */
  feature?: boolean;
}) {
  const days = dates ? rentalDays(dates.from, dates.to) : null;
  const href = days && dates ? `/items/${item.id}?from=${dates.from}&to=${dates.to}` : `/items/${item.id}`;

  return (
    <Link href={href} className="group tag-v tag-outline relative block h-full hover:bg-ink">
      <article className="tag-v relative flex h-full flex-col bg-card px-3 pt-8 pb-0">
        <span className="tag-hole left-1/2 top-3 -translate-x-1/2" aria-hidden />
        {/* The code printed on the owner's tag, as on a real rental ticket. */}
        <span className="absolute top-2.5 left-5 font-mono text-code font-medium text-ink-soft">
          <span className="sr-only">Tag </span>
          {item.code}
        </span>
        <ItemImage
          item={item}
          eager={eager}
          className={cn("aspect-[4/3] w-full rounded-card", feature && "lg:aspect-auto lg:min-h-72 lg:flex-1")}
        />
        <div className={cn("flex flex-col gap-1 px-1 pt-3 pb-3", !feature && "flex-1")}>
          <h3
            className={cn(
              "leading-snug underline-offset-4 group-hover:underline",
              feature ? "type-semi text-3xl font-extrabold" : "font-semibold",
            )}
          >
            {item.title}
          </h3>
          <p className="text-sm">
            Lent by <span className="font-semibold">{firstName(item.owner.name)}</span> in {item.area}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
            <ItemDistance area={item.area} fallbackKm={item.distanceKm ?? undefined} />
            {item.owner.verified && (
              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                <span aria-hidden className="grid size-4 place-items-center rounded-full bg-ok-wash text-ok-ink">
                  <CheckIcon className="size-3" strokeWidth={3} />
                </span>
                Verified owner
              </span>
            )}
          </p>
          {days ? (
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ok-ink">
              <span aria-hidden className="size-2 shrink-0 rounded-full bg-ok" />
              Free on your dates
            </p>
          ) : (
            <AvailabilityNote item={item} />
          )}
        </div>
        <div className="perforated -mx-3 mt-auto px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            {days ? (
              <p className="whitespace-nowrap">
                <span className="type-price text-3xl">{formatINR(rentFor(item, days))}</span>
                <span className="text-sm text-ink-soft">
                  {" "}
                  for {days} {days === 1 ? "day" : "days"}
                </span>
              </p>
            ) : (
              <p className="whitespace-nowrap">
                <span className={cn("type-price", feature ? "text-4xl" : "text-3xl")}>{formatINR(item.prices.oneDay)}</span>
                <span className="text-sm text-ink-soft"> a day</span>
              </p>
            )}
            <p className="shrink-0 text-sm">
              <span className="font-semibold">{formatRating(item.rating)}</span>
              {item.reviewCount > 0 && <span className="sr-only"> from {item.reviewCount} reviews</span>}
            </p>
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {item.deliveryFee === null ? "Pickup only" : `Pickup, or delivery for ${formatINR(item.deliveryFee)}`}
          </p>
        </div>
      </article>
      {item.popular && !hidePopular && (
        <Badge tone="popular" className="absolute right-5 top-10">
          Popular
        </Badge>
      )}
    </Link>
  );
}

/**
 * A smaller, sideways tag for the rows beside a feature card: hole on the left, picture, details,
 * and the price on a perforated stub at the right (under the details on phones).
 */
export function ItemCardCompact({ item }: { item: Item }) {
  const price = (
    <>
      <span className="type-price text-2xl">{formatINR(item.prices.oneDay)}</span>
      <span className="text-xs text-ink-soft"> a day</span>
    </>
  );
  return (
    <Link href={`/items/${item.id}`} className="group tag-h tag-outline relative block h-full hover:bg-ink">
      <article className="tag-h relative flex h-full items-stretch bg-card">
        <span className="tag-hole top-1/2 left-3 -translate-y-1/2" aria-hidden />
        <ItemImage item={item} className="my-3 ml-9 size-24 shrink-0 self-center rounded-card sm:size-28" />
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-3">
          <span className="font-mono text-code font-medium text-ink-soft">
            <span className="sr-only">Tag </span>
            {item.code}
          </span>
          <h3 className="leading-snug font-semibold underline-offset-4 group-hover:underline">{item.title}</h3>
          <p className="text-sm">
            Lent by <span className="font-semibold">{firstName(item.owner.name)}</span> in {item.area}
          </p>
          <p className="mt-1 whitespace-nowrap sm:hidden">
            {price}
            <span className="ml-3 text-sm font-semibold">{formatRating(item.rating)}</span>
          </p>
        </div>
        <div className="hidden w-32 shrink-0 flex-col items-end justify-center border-l-2 border-dashed border-rule px-4 sm:flex">
          <p className="whitespace-nowrap">{price}</p>
          <p className="mt-1 text-sm font-semibold">
            {formatRating(item.rating)}
            {item.reviewCount > 0 && <span className="sr-only"> from {item.reviewCount} reviews</span>}
          </p>
        </div>
      </article>
    </Link>
  );
}

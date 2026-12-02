import type { Metadata } from "next";
import { ItemImage } from "@/components/items/item-image";
import { ButtonLink } from "@/components/ui/button";
import { getItem } from "@/lib/data/items";
import { PHOTO_AVOID, PHOTO_COUNT, PHOTO_RULES, PHOTO_SHOTS } from "@/lib/photo-guide";

export const metadata: Metadata = {
  title: "Lend your gear in Ahmedabad",
  description:
    "Earn from cameras, consoles and gadgets you rarely use. Lend them to people near you in Ahmedabad, with a deposit protecting every rental.",
  alternates: { canonical: "/lend" },
  openGraph: { url: "/lend", images: "/opengraph-image" },
};

/**
 * Lend tab. Listing (S13) isn't built yet, so for now this gets owners ready: the photo guide,
 * with an example shot laid out the way the guide asks.
 */
export default async function LendPage() {
  const example = await getItem("sony-a7-iii-kit");

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-x-16 lg:gap-y-10">
        <div>
          <h1 className="type-condensed text-5xl leading-display font-extrabold md:text-6xl">List your gear</h1>
          <p className="mt-4 max-w-xl text-lg text-ink-soft">
            Listing opens in the next update. Get your photos ready now: renters decide from them, and they need to
            trust the photo shows your item as it really is.
          </p>
        </div>

        {example && (
          <figure className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            {/* An overhead shot on manila, with the item's code on a slip in the frame. */}
            <div className="relative rounded-card border border-rule bg-paper p-4">
              <ItemImage item={example} className="aspect-[4/3] w-full rounded-card" />
              <div
                aria-hidden
                className="tag-h absolute right-8 bottom-8 -rotate-6 bg-tag py-2 pr-4 pl-8 font-mono text-sm font-semibold"
              >
                <span className="tag-hole top-1/2 left-2.5 size-2.5 -translate-y-1/2" />
                {example.code}
              </div>
            </div>
            <figcaption className="mt-3 text-sm text-ink-soft">
              Overhead, on manila paper, in daylight, with the code <span className="font-mono">{example.code}</span> in
              the frame.
            </figcaption>
          </figure>
        )}

        <div className="lg:col-start-1">
          <h2 className="type-semi lg:mt-2 text-3xl font-extrabold">How to photograph your item</h2>
          <ol className="mt-6 max-w-xl">
            {PHOTO_RULES.map((rule, index) => (
              <li key={rule.title} className="flex gap-4 border-t border-rule py-5">
                <span aria-hidden className="type-price w-8 shrink-0 pt-0.5 text-lg text-ink-soft">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-semibold">{rule.title}</h3>
                  <p className="mt-1 text-ink-soft">{rule.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid max-w-xl gap-8 sm:grid-cols-[3fr_2fr]">
            <section aria-labelledby="shots">
              <h2 id="shots" className="font-semibold">
                Take {PHOTO_COUNT.min} to {PHOTO_COUNT.max} photos
              </h2>
              <ul className="mt-2 space-y-1.5 text-ink-soft">
                {PHOTO_SHOTS.map((shot) => (
                  <li key={shot} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" />
                    {shot}
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="avoid">
              <h2 id="avoid" className="font-semibold">
                Leave out
              </h2>
              <ul className="mt-2 space-y-1.5 text-ink-soft">
                {PHOTO_AVOID.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 h-0.5 w-2 shrink-0 bg-booked" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <ButtonLink href="/search" variant="secondary" className="mt-10">
            See how others list
          </ButtonLink>
        </div>

      </div>
    </div>
  );
}

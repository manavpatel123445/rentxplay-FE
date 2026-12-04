import Image from "next/image";
import Link from "next/link";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { categoryPath } from "@/lib/catalogue";
import { formatINR } from "@/lib/format";
import type { CategorySlug } from "@/lib/types";

/** `fromRate` is the cheapest per-day rate in the category (from `lowestDayRate`). */
export type CategoryTile = { slug: CategorySlug; name: string; fromRate: number; imageUrl: string };

/** String lengths (px) and tilts (deg), so the tags hang unevenly like on a real rail. Static: no motion. */
const DROPS = [20, 48, 30, 56, 24, 42, 34];
const TILTS = [-2, 1.5, -1, 2.5, -1.5, 1, -2.5];

/**
 * Categories as rental tags hanging from a rail on strings of different lengths, each with a real
 * listing's picture. A swipeable row on phones; from tablet up they hang side by side.
 */
export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  return (
    <RevealGroup
      list
      className="-mx-5 mt-8 flex snap-x overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-7"
    >
      {tiles.map((tile, index) => {
        const drop = DROPS[index % DROPS.length];
        return (
          <RevealItem
            list
            key={tile.slug}
            // Each item carries its own piece of the rail, so the rail stays unbroken as the row scrolls.
            className="relative w-36 shrink-0 snap-start border-t-4 border-ink px-2 sm:w-auto"
          >
            {/* The string, running from the rail into the tag's hole. */}
            <span
              aria-hidden
              className="absolute top-0 left-1/2 z-10 w-px -translate-x-1/2 bg-ink"
              style={{ height: drop + 17 }}
            />
            <Link
              href={categoryPath(tile.slug)}
              style={{ marginTop: drop, rotate: `${TILTS[index % TILTS.length]}deg` }}
              className="group tag-v tag-outline block origin-top hover:bg-ink"
            >
              <span className="tag-v relative flex flex-col bg-card px-2 pt-7 pb-3">
                <span className="tag-hole top-2.5 left-1/2 -translate-x-1/2" aria-hidden />
                <span className="relative block aspect-square overflow-hidden rounded-card bg-paper">
                  <Image src={tile.imageUrl} alt="" fill unoptimized sizes="160px" className="object-cover" />
                </span>
                <span className="mt-2 px-1 font-semibold group-hover:underline">{tile.name}</span>
                <span className="px-1 text-sm text-ink-soft">From {formatINR(tile.fromRate)} a day</span>
              </span>
            </Link>
          </RevealItem>
        );
      })}
    </RevealGroup>
  );
}

"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { AreaMap } from "@/components/search/area-map";
import { HeroSearch, type Suggestion } from "@/components/search/hero-search";
import { HeroTag } from "./hero-tag";
import { PromiseTicket } from "./promise-ticket";

// Long enough to read the tag after its ~1s turn.
const CYCLE_MS = 4000;

/**
 * S01 hero. The search field's example and the yellow tag show the same item and change together,
 * so the page demonstrates a search before the renter types. Cycling stops while the renter is
 * using the search or pointing at the tag, and never runs for reduced motion.
 */
export function Hero({
  suggestions,
  categories,
  areas,
  city,
  areasLine,
}: {
  suggestions: Suggestion[];
  categories: { slug: string; name: string }[];
  areas: { name: string; count: number }[];
  city: string;
  areasLine: string;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [searching, setSearching] = useState(false);
  const [onTag, setOnTag] = useState(false);
  const paused = searching || onTag || Boolean(reduce);

  useEffect(() => {
    if (paused || suggestions.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % suggestions.length), CYCLE_MS);
    return () => clearInterval(timer);
  }, [paused, suggestions.length]);

  // Undefined only with an empty catalogue: no example in the search box and no swinging tag then.
  const featured = suggestions.at(index);

  return (
    <section aria-labelledby="hero-title" className="mx-auto max-w-6xl px-5 pt-8 pb-14 md:pt-14 md:pb-20">
      {/* minmax(0,1fr): without it the tag's 415px min width pushed phones 2px wider than the screen. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16">
        <div
          onFocus={() => setSearching(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget instanceof Node ? event.relatedTarget : null)) setSearching(false);
          }}
        >
          <h1
            id="hero-title"
            className="type-condensed max-w-3xl text-hero font-extrabold tracking-tight"
          >
            Rent gadgets from people near you
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">{areasLine}</p>

          <div className="mt-8">
            <HeroSearch
              suggestions={suggestions}
              categories={categories}
              areas={areas}
              city={city}
              example={featured?.title}
              // The home page draws the area map right below the search bar; one map is enough.
              areaMap={false}
            />
          </div>

          <PromiseTicket />
        </div>

        {featured && <HeroTag item={featured} eager={index === 0} onHoverChange={setOnTag} />}
      </div>

      {/* Where the gear is: each area links to its search results. */}
      <div className="mt-12 grid gap-5 lg:mt-16 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div>
          <h2 className="type-semi text-2xl font-extrabold">
            Gear in {areas.length} areas of {city}
          </h2>
          <p className="mt-2 text-ink-soft">Tap an area to see what people lend there.</p>
        </div>
        <AreaMap
          areas={areas}
          hrefFor={(name) => `/search?area=${encodeURIComponent(name)}`}
          className="aspect-[4/3] w-full sm:aspect-[2/1] lg:aspect-[5/2]"
        />
      </div>
    </section>
  );
}

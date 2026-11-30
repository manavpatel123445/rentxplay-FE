"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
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

  const featured = suggestions[index];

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
            className="type-condensed max-w-3xl text-[clamp(2.75rem,7vw,5.25rem)] leading-[0.95] font-extrabold tracking-tight"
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
              example={featured.title}
            />
          </div>

          <PromiseTicket />
        </div>

        <HeroTag item={featured} eager={index === 0} onHoverChange={setOnTag} />
      </div>
    </section>
  );
}

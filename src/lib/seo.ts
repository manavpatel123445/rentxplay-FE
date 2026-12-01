import type { CategorySlug } from "./types";

/**
 * SEO helpers shared by pages: description length, search-page wording, JSON-LD serialising.
 * Pure functions, no Next.js imports, so they are easy to test.
 */

/** Google shows about 155–160 characters of a description. */
export const DESCRIPTION_MAX = 160;

/** Joins sentences in order, stopping before the one that would push the text past `max`. */
export function clampDescription(sentences: string[], max = DESCRIPTION_MAX) {
  let text = "";
  for (const sentence of sentences) {
    const next = text ? `${text} ${sentence}` : sentence;
    if (next.length > max) break;
    text = next;
  }
  return text || sentences[0].slice(0, max);
}

/** How people search for each category ("rent drones"), for titles and descriptions. */
export const CATEGORY_SEARCH_NAME: Record<CategorySlug, string> = {
  cameras: "cameras",
  gaming: "gaming consoles",
  drones: "drones",
  laptops: "laptops",
  phones: "phones",
  audio: "speakers and audio gear",
  projectors: "projectors",
};

/**
 * JSON-LD for a <script type="application/ld+json">. Escapes "<" so text from listings can never
 * close the script tag and inject HTML (as the Next.js JSON-LD guide advises).
 */
export function serializeJsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

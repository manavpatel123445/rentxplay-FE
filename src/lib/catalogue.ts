/**
 * The fixed parts of the catalogue: the city and the categories the site has icons and pages for.
 * Listings come from the API through src/lib/data/items.ts.
 */
import type { Category, CategorySlug } from "./types";

export const CITY = "Ahmedabad";

export const categories: Category[] = [
  { slug: "cameras", name: "Cameras" },
  { slug: "gaming", name: "Gaming" },
  { slug: "drones", name: "Drones" },
  { slug: "laptops", name: "Laptops" },
  { slug: "phones", name: "Phones" },
  { slug: "audio", name: "Audio" },
  { slug: "projectors", name: "Projectors" },
];

export function isCategorySlug(slug: string): slug is CategorySlug {
  return categories.some((c) => c.slug === slug);
}

/** The category's landing page ("Rent cameras in Ahmedabad"): link here, not to /search?category=. */
export const categoryPath = (slug: CategorySlug) => `/rent/${slug}`;

export function categoryName(slug: CategorySlug) {
  return categories.find((c) => c.slug === slug)?.name ?? slug;
}

export type SearchFilters = {
  q?: string;
  category?: string;
  /** An Ahmedabad neighbourhood from `areas`. Nearby search by radius comes later (FR-12). */
  area?: string;
  delivery?: boolean;
  maxPrice?: number;
  sort?: "recommended" | "price" | "distance" | "rating";
  /** The renter's area, for the "distance" sort. Without it, distance from the city centre is used. */
  near?: string;
  /**
   * ISO dates. When both are set, items booked in that window, or that can't be rented for that
   * many days (owner's minimum and maximum), are left out.
   */
  from?: string;
  to?: string;
};

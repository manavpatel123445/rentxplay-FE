export type CategorySlug =
  | "cameras"
  | "gaming"
  | "drones"
  | "laptops"
  | "phones"
  | "audio"
  | "projectors";

export type Category = {
  slug: CategorySlug;
  name: string;
};

/** Per-day rates by booking length (PRD business rule: tiered price). */
export type PriceTiers = {
  oneDay: number;
  threePlus: number;
  sevenPlus: number;
};

export type Review = {
  author: string;
  rating: number;
  text: string;
  /** ISO date the review was written. */
  date: string;
  /** How long the rental lasted, shown as a "Returned in X days" stamp. Not sent by the API yet. */
  rentalDays?: number;
};

export type Item = {
  id: string;
  /** Printed on the owner's GearLoop tag and shown in listing photos, e.g. "GL-0421". */
  code: string;
  title: string;
  /** The cover photo from the API, or null; see itemPhoto() in src/lib/item-photo.ts. */
  photoUrl: string | null;
  /** All photo URLs in display order (cover first). */
  photos: string[];
  category: CategorySlug;
  description: string;
  inTheBox: string[];
  condition: "Like new" | "Good" | "Fair";
  prices: PriceTiers;
  deposit: number;
  /** null = pickup only */
  deliveryFee: number | null;
  deliveryRadiusKm: number | null;
  minDays: number;
  maxDays: number;
  area: string;
  /** From the city centre to the item's area, or null for an area we have no centre for. */
  distanceKm: number | null;
  /** `rating` is null until someone has reviewed them. */
  owner: { name: string; rating: number | null; rentals: number; verified: boolean; replyHours: number };
  /** Null until the item has a review. */
  rating: number | null;
  reviewCount: number;
  popular: boolean;
  /** Booked or blocked date ranges, ISO dates, inclusive. */
  unavailable: { from: string; to: string }[];
  reviews: Review[];
};

export type Handover = "pickup" | "delivery";

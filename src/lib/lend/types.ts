export type ListingCondition = "like_new" | "good" | "fair";
export type ListingStatus = "draft" | "pending_review" | "live" | "paused" | "rejected";

export type OwnerPhoto = {
  id?: string;
  s3Key: string;
  url: string;
  width: number | null;
  height: number | null;
};

export type OwnerItem = {
  id: string;
  slug: string;
  title: string;
  description: string;
  inTheBox: string[];
  condition: ListingCondition;
  specs: Record<string, string | number | boolean>;
  category: { id: string; slug: string; name: string };
  coverPhotoUrl: string | null;
  photos: OwnerPhoto[];
  pricesPaise: { oneDay: number; threePlus: number; sevenPlus: number };
  depositPaise: number;
  deliveryFeePaise: number | null;
  deliveryRadiusKm: number | null;
  minDays: number;
  maxDays: number;
  area: string;
  location: { lat: number; lng: number };
  pickupInstructions: string | null;
  status: ListingStatus;
  rejectionReason: string | null;
  rating: number | null;
  reviewCount: number;
  popular: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ItemBlock = {
  id: string;
  from: string;
  to: string;
  reason: string | null;
  createdAt: string;
};

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
};

export const STATUS_LABELS: Record<ListingStatus, string> = {
  draft: "Draft",
  pending_review: "Pending review",
  live: "Live",
  paused: "Paused",
  rejected: "Needs changes",
};

export type ListingPayload = {
  title: string;
  categoryId: string;
  description: string;
  inTheBox: string[];
  condition: ListingCondition;
  specs: Record<string, string | number | boolean>;
  pricesPaise: { oneDay: number; threePlus: number; sevenPlus: number };
  depositPaise: number;
  delivery: { feePaise: number; radiusKm: number } | null;
  minDays: number;
  maxDays: number;
  area: string;
  location: { lat: number; lng: number };
  pickupInstructions: string | null;
  photos: { s3Key: string; width: number | null; height: number | null }[];
};

export type ListingFormResult = {
  ok?: boolean;
  id?: string;
  slug?: string;
  error?: string;
  fields?: Record<string, string>;
};

import "server-only";
import { ApiError, authedApi, isApiError } from "@/lib/api/client";
import { safeMediaUrl } from "@/lib/data/items";
import type { ItemBlock, ListingCondition, ListingStatus, OwnerItem, OwnerPhoto } from "./types";

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (o: Json, key: string) => (typeof o[key] === "string" ? (o[key] as string) : null);
const num = (o: Json, key: string) => (typeof o[key] === "number" && Number.isFinite(o[key]) ? (o[key] as number) : null);

function parseCondition(value: string | null): ListingCondition {
  if (value === "like_new" || value === "fair") return value;
  return "good";
}

function parseStatus(value: string | null): ListingStatus {
  if (value === "draft" || value === "pending_review" || value === "live" || value === "paused" || value === "rejected") {
    return value;
  }
  return "pending_review";
}

function parseSpecs(raw: unknown): Record<string, string | number | boolean> {
  if (!isObject(raw)) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
      out[key] = val;
    }
  }
  return out;
}

export function parseOwnerItem(raw: unknown): OwnerItem | null {
  if (!isObject(raw)) return null;
  const id = str(raw, "id");
  const slug = str(raw, "slug");
  const title = str(raw, "title");
  const area = str(raw, "area");
  const category = isObject(raw.category) ? raw.category : null;
  const catId = category ? str(category, "id") : null;
  const catSlug = category ? str(category, "slug") : null;
  const catName = category ? str(category, "name") : null;
  const prices = isObject(raw.pricesPaise) ? raw.pricesPaise : null;
  const oneDay = prices ? num(prices, "oneDay") : null;
  const threePlus = prices ? num(prices, "threePlus") : null;
  const sevenPlus = prices ? num(prices, "sevenPlus") : null;
  const depositPaise = num(raw, "depositPaise");
  const location = isObject(raw.location) ? raw.location : null;
  const lat = location ? num(location, "lat") : null;
  const lng = location ? num(location, "lng") : null;
  const createdAt = str(raw, "createdAt");
  const updatedAt = str(raw, "updatedAt");
  if (
    !id ||
    !slug ||
    !title ||
    !area ||
    !catId ||
    !catSlug ||
    !catName ||
    oneDay === null ||
    threePlus === null ||
    sevenPlus === null ||
    depositPaise === null ||
    lat === null ||
    lng === null ||
    !createdAt ||
    !updatedAt
  ) {
    return null;
  }

  const photos = Array.isArray(raw.photos)
    ? raw.photos.flatMap((entry): OwnerPhoto[] => {
        if (!isObject(entry)) return [];
        const s3Key = str(entry, "s3Key");
        const url = safeMediaUrl(str(entry, "url"));
        if (!s3Key || !url) return [];
        return [{ id: str(entry, "id") ?? undefined, s3Key, url, width: num(entry, "width"), height: num(entry, "height") }];
      })
    : [];

  return {
    id,
    slug,
    title,
    description: str(raw, "description") ?? "",
    inTheBox: Array.isArray(raw.inTheBox) ? raw.inTheBox.filter((x): x is string => typeof x === "string") : [],
    condition: parseCondition(str(raw, "condition")),
    specs: parseSpecs(raw.specs),
    category: { id: catId, slug: catSlug, name: catName },
    coverPhotoUrl: safeMediaUrl(str(raw, "coverPhotoUrl")),
    photos,
    pricesPaise: { oneDay, threePlus, sevenPlus },
    depositPaise,
    deliveryFeePaise: num(raw, "deliveryFeePaise"),
    deliveryRadiusKm: num(raw, "deliveryRadiusKm"),
    minDays: num(raw, "minDays") ?? 1,
    maxDays: num(raw, "maxDays") ?? 30,
    area,
    location: { lat, lng },
    pickupInstructions: str(raw, "pickupInstructions"),
    status: parseStatus(str(raw, "status")),
    rejectionReason: str(raw, "rejectionReason"),
    rating: num(raw, "rating"),
    reviewCount: num(raw, "reviewCount") ?? 0,
    popular: raw.popular === true,
    createdAt,
    updatedAt,
  };
}

export async function listMyItems(): Promise<{ items: OwnerItem[]; error?: string }> {
  try {
    const data = await authedApi("/me/items?limit=50", { busyRetries: 0 }, { refresh: "reuse" });
    if (!isObject(data) || !Array.isArray(data.data)) {
      return { items: [], error: "We couldn't load your listings just now." };
    }
    return { items: data.data.flatMap((entry) => parseOwnerItem(entry) ?? []) };
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) return { items: [], error: "Log in again to see your listings." };
    if (error instanceof ApiError) return { items: [], error: "We couldn't load your listings just now." };
    throw error;
  }
}

export async function getMyItem(id: string): Promise<OwnerItem | null> {
  const { items } = await listMyItems();
  return items.find((item) => item.id === id || item.slug === id) ?? null;
}

export async function listItemBlocks(itemId: string): Promise<{ blocks: ItemBlock[]; error?: string }> {
  try {
    const data = await authedApi(`/items/${encodeURIComponent(itemId)}/blocks`, { busyRetries: 0 }, { refresh: "reuse" });
    if (!isObject(data) || !Array.isArray(data.data)) {
      return { blocks: [], error: "We couldn't load blocked dates just now." };
    }
    const blocks = data.data.flatMap((entry): ItemBlock[] => {
      if (!isObject(entry)) return [];
      const id = str(entry, "id");
      const from = str(entry, "from");
      const to = str(entry, "to");
      const createdAt = str(entry, "createdAt");
      if (!id || !from || !to || !createdAt) return [];
      return [{ id, from, to, reason: str(entry, "reason"), createdAt }];
    });
    return { blocks };
  } catch (error) {
    if (error instanceof ApiError) return { blocks: [], error: "We couldn't load blocked dates just now." };
    throw error;
  }
}

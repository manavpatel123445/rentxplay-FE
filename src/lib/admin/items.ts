import "server-only";
import { ApiError, authedApi } from "@/lib/api/client";
import { parseOwnerItem } from "@/lib/lend/items";
import type { ListingStatus, OwnerItem } from "@/lib/lend/types";

export type AdminOwnerSummary = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  area: string | null;
  kycStatus: string;
  strikes: number;
  blocked: boolean;
  deleted: boolean;
};

export type AdminItem = OwnerItem & {
  reportCount: number;
  owner: AdminOwnerSummary;
};

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (o: Json, key: string) => (typeof o[key] === "string" ? (o[key] as string) : null);
const num = (o: Json, key: string) => (typeof o[key] === "number" && Number.isFinite(o[key]) ? (o[key] as number) : null);

function parseAdminItem(raw: unknown): AdminItem | null {
  const base = parseOwnerItem(raw);
  if (!base || !isObject(raw) || !isObject(raw.owner)) return null;
  const owner = raw.owner;
  const ownerId = str(owner, "id");
  const email = str(owner, "email");
  if (!ownerId || !email) return null;

  return {
    ...base,
    reportCount: num(raw, "reportCount") ?? 0,
    owner: {
      id: ownerId,
      email,
      name: str(owner, "name"),
      phone: str(owner, "phone"),
      area: str(owner, "area"),
      kycStatus: str(owner, "kycStatus") ?? "none",
      strikes: num(owner, "strikes") ?? 0,
      blocked: owner.blocked === true,
      deleted: owner.deleted === true,
    },
  };
}

export async function listAdminItems(status: ListingStatus): Promise<{ items: AdminItem[]; error?: string }> {
  try {
    const data = await authedApi(
      `/admin/items?status=${encodeURIComponent(status)}&limit=50`,
      { busyRetries: 0 },
      { refresh: "reuse" },
    );
    if (!isObject(data) || !Array.isArray(data.data)) {
      return { items: [], error: "We couldn't load the moderation queue just now." };
    }
    return { items: data.data.flatMap((entry) => parseAdminItem(entry) ?? []) };
  } catch (error) {
    if (error instanceof ApiError) {
      return { items: [], error: error.message };
    }
    throw error;
  }
}

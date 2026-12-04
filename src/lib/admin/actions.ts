"use server";

import { revalidatePath, updateTag } from "next/cache";
import { ApiError, authedApi } from "@/lib/api/client";
import { requireAdminSession } from "@/lib/auth/session";
import { ITEMS_TAG, itemTag } from "@/lib/data/items";

export type AdminActionState = { error?: string; ok?: string };

function refreshModerationCache(slug?: string) {
  updateTag(ITEMS_TAG);
  if (slug) updateTag(itemTag(slug));
  revalidatePath("/admin");
}

export async function approveItemAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdminSession("/admin");
  const id = formData.get("itemId");
  const slug = formData.get("slug");
  if (typeof id !== "string" || !id) return { error: "Missing listing id." };

  try {
    await authedApi(`/admin/items/${encodeURIComponent(id)}/approve`, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }

  refreshModerationCache(typeof slug === "string" ? slug : undefined);
  return { ok: "Listing approved." };
}

export async function rejectItemAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdminSession("/admin");
  const id = formData.get("itemId");
  const slug = formData.get("slug");
  const rawReason = formData.get("reason");
  const reason = typeof rawReason === "string" ? rawReason.trim() : "";
  if (typeof id !== "string" || !id) return { error: "Missing listing id." };
  if (!reason) return { error: "Give a reason for rejecting this listing." };

  try {
    await authedApi(`/admin/items/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      body: { reason },
    });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }

  refreshModerationCache(typeof slug === "string" ? slug : undefined);
  return { ok: "Listing rejected." };
}

export async function toggleUserBlockAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  await requireAdminSession("/admin");
  const userId = formData.get("userId");
  const slug = formData.get("slug");
  const action = formData.get("action");
  if (typeof userId !== "string" || !userId || (action !== "block" && action !== "unblock")) {
    return { error: "Invalid account action." };
  }

  try {
    await authedApi(`/admin/users/${encodeURIComponent(userId)}/${action}`, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }

  refreshModerationCache(typeof slug === "string" ? slug : undefined);
  return { ok: action === "block" ? "Owner account blocked." : "Owner account unblocked." };
}

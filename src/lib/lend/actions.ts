"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, authedApi, isApiError } from "@/lib/api/client";
import { endSession, getSessionState } from "@/lib/auth/session";
import { ITEMS_TAG, itemTag } from "@/lib/data/items";
import { parseOwnerItem } from "./items";
import type { ListingFormResult, ListingPayload } from "./types";

function refreshListingCache(slug?: string) {
  updateTag(ITEMS_TAG);
  if (slug) updateTag(itemTag(slug));
}

const SESSION_UNKNOWN: ListingFormResult = { error: "We couldn't check your session just now. Try again." };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/**
 * Server Actions take whatever the browser sends, so check the payload's shape before using it
 * (a stale bundle or a hand-made request mustn't crash the action). The API checks the values.
 */
function checkPayload(payload: unknown, needPhotos: boolean): ListingFormResult | null {
  const invalid = { error: "Something in the form didn't come through. Reload the page and try again." };
  if (!isRecord(payload)) return invalid;
  const prices = payload.pricesPaise;
  if (
    typeof payload.title !== "string" ||
    typeof payload.categoryId !== "string" ||
    typeof payload.description !== "string" ||
    typeof payload.area !== "string" ||
    !Array.isArray(payload.inTheBox) ||
    !isRecord(prices) ||
    !isNumber(prices.oneDay) ||
    !isNumber(prices.threePlus) ||
    !isNumber(prices.sevenPlus) ||
    !isNumber(payload.depositPaise) ||
    !isNumber(payload.minDays) ||
    !isNumber(payload.maxDays) ||
    !isRecord(payload.location) ||
    !Array.isArray(payload.photos)
  ) {
    return invalid;
  }
  if (needPhotos && (payload.photos.length < 3 || payload.photos.length > 8)) {
    return { error: "Add 3 to 8 photos before submitting.", fields: { photos: "Add 3 to 8 photos." } };
  }
  return null;
}

function mapActionError(error: unknown): ListingFormResult {
  if (isApiError(error, "UNAUTHENTICATED")) {
    return { error: "Your session ended. Log in again and retry." };
  }
  if (isApiError(error, "EMAIL_NOT_VERIFIED")) {
    return { error: "Verify your email on your account page before publishing a listing." };
  }
  if (isApiError(error, "LISTING_SUSPENDED")) {
    return { error: error.message };
  }
  if (isApiError(error, "VALIDATION_FAILED")) {
    return { error: error.message, fields: error.fields };
  }
  if (error instanceof ApiError) {
    return { error: error.message };
  }
  throw error;
}

export async function createListingAction(payload: ListingPayload): Promise<ListingFormResult> {
  // Only a real logout goes to /login: when the API can't answer, the form keeps its data and photos.
  const session = await getSessionState();
  if (session.status === "out") redirect("/login?next=/lend/new");
  if (session.status === "unknown") return SESSION_UNKNOWN;
  if (!session.user.emailVerified) {
    return { error: "Verify your email on your account page before listing an item." };
  }
  const problem = checkPayload(payload, true);
  if (problem) return problem;

  let createdId: string | undefined;
  let createdSlug: string | undefined;
  try {
    const created = parseOwnerItem(
      await authedApi("/items", {
        method: "POST",
        body: {
          title: payload.title,
          categoryId: payload.categoryId,
          description: payload.description,
          inTheBox: payload.inTheBox,
          condition: payload.condition,
          specs: payload.specs,
          pricesPaise: payload.pricesPaise,
          depositPaise: payload.depositPaise,
          delivery: payload.delivery,
          minDays: payload.minDays,
          maxDays: payload.maxDays,
          area: payload.area,
          location: payload.location,
          ...(payload.pickupInstructions ? { pickupInstructions: payload.pickupInstructions } : {}),
        },
      }),
    );
    if (!created) return { error: "The API sent an unexpected listing response." };
    createdId = created.id;
    createdSlug = created.slug;

    await authedApi(`/items/${encodeURIComponent(created.id)}/photos`, {
      method: "PUT",
      body: { photos: payload.photos },
    });
  } catch (error) {
    // Clean up an item that was created before its photo attachment failed so no photo-less draft lingers.
    if (createdId) {
      try {
        await authedApi(`/items/${encodeURIComponent(createdId)}`, { method: "DELETE" });
      } catch (cleanupError) {
        console.error("createListingAction: rollback delete failed", cleanupError);
      }
    }
    return mapActionError(error);
  }

  refreshListingCache(createdSlug);
  revalidatePath("/lend");
  return { ok: true, id: createdId, slug: createdSlug };
}

export async function updateListingAction(
  id: string,
  payload: ListingPayload,
  photosChanged: boolean,
): Promise<ListingFormResult> {
  const session = await getSessionState();
  if (session.status === "out") redirect(`/login?next=${encodeURIComponent(`/lend/${id}/edit`)}`);
  if (session.status === "unknown") return SESSION_UNKNOWN;
  if (typeof id !== "string" || !id) return { error: "Listing not found." };
  const problem = checkPayload(payload, photosChanged === true);
  if (problem) return problem;

  let slug: string | undefined;
  try {
    const updated = parseOwnerItem(
      await authedApi(`/items/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: {
          title: payload.title,
          categoryId: payload.categoryId,
          description: payload.description,
          inTheBox: payload.inTheBox,
          condition: payload.condition,
          specs: payload.specs,
          pricesPaise: payload.pricesPaise,
          depositPaise: payload.depositPaise,
          delivery: payload.delivery,
          minDays: payload.minDays,
          maxDays: payload.maxDays,
          area: payload.area,
          location: payload.location,
          pickupInstructions: payload.pickupInstructions,
        },
      }),
    );
    slug = updated?.slug;
    if (photosChanged) {
      const photoUpdated = parseOwnerItem(
        await authedApi(`/items/${encodeURIComponent(id)}/photos`, {
          method: "PUT",
          body: { photos: payload.photos },
        }),
      );
      slug = photoUpdated?.slug ?? slug;
    }
  } catch (error) {
    return mapActionError(error);
  }

  refreshListingCache(slug);
  revalidatePath("/lend");
  revalidatePath(`/lend/${id}/edit`);
  return { ok: true, id, slug };
}

export type ListingMutationState = { error?: string };

export async function toggleListingPauseAction(
  _prev: ListingMutationState,
  formData: FormData,
): Promise<ListingMutationState> {
  const id = formData.get("itemId");
  const slug = formData.get("slug");
  const action = formData.get("action");
  if (typeof id !== "string" || (action !== "pause" && action !== "resume")) {
    return { error: "Invalid listing action." };
  }
  try {
    await authedApi(`/items/${encodeURIComponent(id)}/${action}`, { method: "POST" });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) {
      await endSession();
      redirect("/login?next=/lend");
    }
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  refreshListingCache(typeof slug === "string" ? slug : undefined);
  revalidatePath("/lend");
  return {};
}

export async function deleteListingAction(
  _prev: ListingMutationState,
  formData: FormData,
): Promise<ListingMutationState> {
  const id = formData.get("itemId");
  const slug = formData.get("slug");
  if (typeof id !== "string" || !id) return { error: "Invalid listing." };
  try {
    await authedApi(`/items/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) {
      await endSession();
      redirect("/login?next=/lend");
    }
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }
  refreshListingCache(typeof slug === "string" ? slug : undefined);
  revalidatePath("/lend");
  return {};
}

export type BlockActionState = { error?: string; ok?: boolean };

export async function createBlockAction(_prev: BlockActionState, formData: FormData): Promise<BlockActionState> {
  const itemId = formData.get("itemId");
  const slug = formData.get("slug");
  const from = formData.get("from");
  const to = formData.get("to");
  const rawReason = formData.get("reason");
  const reason = typeof rawReason === "string" ? rawReason.trim() : "";

  if (typeof itemId !== "string" || typeof from !== "string" || typeof to !== "string" || !from || !to) {
    return { error: "Pick both a start date and an end date." };
  }
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) return { error: "Pick the dates from the calendar." };
  if (from > to) return { error: "The end date must be on or after the start date." };

  try {
    await authedApi(`/items/${encodeURIComponent(itemId)}/blocks`, {
      method: "POST",
      body: { from, to, ...(reason ? { reason } : {}) },
    });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) redirect(`/login?next=/lend/${encodeURIComponent(itemId)}/edit`);
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }

  refreshListingCache(typeof slug === "string" ? slug : undefined);
  revalidatePath(`/lend/${itemId}/edit`);
  return { ok: true };
}

export async function deleteBlockAction(_prev: BlockActionState, formData: FormData): Promise<BlockActionState> {
  const itemId = formData.get("itemId");
  const slug = formData.get("slug");
  const blockId = formData.get("blockId");
  if (typeof itemId !== "string" || typeof blockId !== "string") return { error: "Blocked range not found." };

  try {
    await authedApi(`/items/${encodeURIComponent(itemId)}/blocks/${encodeURIComponent(blockId)}`, {
      method: "DELETE",
    });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) redirect(`/login?next=/lend/${encodeURIComponent(itemId)}/edit`);
    if (error instanceof ApiError) return { error: error.message };
    throw error;
  }

  refreshListingCache(typeof slug === "string" ? slug : undefined);
  revalidatePath(`/lend/${itemId}/edit`);
  return { ok: true };
}

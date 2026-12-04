"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, authedApi, isApiError } from "@/lib/api/client";
import { endSession } from "./session";

export type SessionActionState = { error?: string };

export async function revokeSessionAction(_prev: SessionActionState, formData: FormData): Promise<SessionActionState> {
  const id = formData.get("sessionId");
  const isCurrent = formData.get("current") === "1";
  if (typeof id !== "string" || !id) return { error: "Session not found." };

  try {
    await authedApi(`/me/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) {
      await endSession();
      redirect("/login?next=/account");
    }
    if (isApiError(error, "NOT_FOUND")) {
      revalidatePath("/account");
      return {};
    }
    if (error instanceof ApiError) {
      return { error: "We couldn't log out that device just now. Wait a moment, then try again." };
    }
    throw error;
  }

  if (isCurrent) {
    await endSession();
    redirect("/login");
  }
  revalidatePath("/account");
  return {};
}

export async function logOutAllAction(): Promise<SessionActionState> {
  try {
    await authedApi("/auth/logout-all", { method: "POST" });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) {
      await endSession();
      redirect("/login");
    }
    if (error instanceof ApiError) {
      return { error: "We couldn't log out all devices just now. Wait a moment, then try again." };
    }
    throw error;
  }
  await endSession();
  redirect("/");
}

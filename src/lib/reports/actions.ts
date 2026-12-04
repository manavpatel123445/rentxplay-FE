"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { ApiError, authedApi, isApiError, visitorIp } from "@/lib/api/client";
import { getItem } from "@/lib/data/items";
import { allow } from "@/lib/rate-limit";
import { MAX_REPORT_DETAILS, isReportReason, type ReportState } from "./reasons";

/** Per account: enough for a real problem, too few to flood the review queue (S21). */
const REPORTS_PER_HOUR = 5;
/** Per network: stops one client from rotating demo accounts to get round the per-account limit. */
const REPORTS_PER_IP_PER_HOUR = 20;
const HOUR_MS = 60 * 60 * 1000;

export async function reportListing(_prev: ReportState, formData: FormData): Promise<ReportState> {
  // Reports need a verified account, so each one is tied to someone real and can be limited.
  const user = await getSession();
  if (!user) return { error: "Log in to report a listing. It keeps reports tied to real renters." };

  const itemId = formData.get("itemId");
  const reason = formData.get("reason");
  const rawDetails = formData.get("details");
  const details = typeof rawDetails === "string" ? rawDetails.trim() : "";
  const values = { reason: typeof reason === "string" ? reason : undefined, details };
  if (!user.emailVerified) {
    return { error: "Verify your email on your account page before reporting a listing.", values };
  }

  if (typeof itemId !== "string" || !itemId) {
    return { error: "We couldn't find this listing. Reload the page and try again.", values };
  }

  let found: boolean;
  try {
    found = (await getItem(itemId)) !== null;
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { error: "We couldn't check this listing just now. Wait a moment, then try again.", values };
  }
  if (!found) {
    return { error: "We couldn't find this listing. Reload the page and try again.", values };
  }
  if (typeof reason !== "string" || !isReportReason(reason)) {
    return { error: "Choose what is wrong with this listing.", values };
  }
  if (details.length > MAX_REPORT_DETAILS) {
    return { error: `Keep the details under ${MAX_REPORT_DETAILS} characters.`, values };
  }
  if (reason === "other" && !details) {
    return { error: "Tell us what is wrong, so we know what to check.", values };
  }

  // Never the left of x-forwarded-for, which the visitor can write: see visitorIp.
  const ip = visitorIp(await headers());
  const overLimit =
    !allow(`report:${user.id}`, REPORTS_PER_HOUR, HOUR_MS) ||
    (ip !== undefined && ip !== "" && !allow(`report-ip:${ip}`, REPORTS_PER_IP_PER_HOUR, HOUR_MS));
  if (overLimit) {
    return { error: "You've sent several reports in the last hour. Try again later.", values };
  }

  try {
    await authedApi(`/items/${encodeURIComponent(itemId)}/reports`, {
      method: "POST",
      body: { reason, ...(details ? { details } : {}) },
    });
  } catch (error) {
    if (isApiError(error, "UNAUTHENTICATED")) {
      return { error: "Log in to report a listing. It keeps reports tied to real renters.", values };
    }
    if (isApiError(error, "EMAIL_NOT_VERIFIED")) {
      return { error: "Verify your email on your account page before reporting a listing.", values };
    }
    if (isApiError(error, "CANNOT_REPORT_OWN_ITEM")) {
      return { error: "You can't report your own listing.", values };
    }
    if (isApiError(error, "RATE_LIMITED")) {
      return { error: "You've sent several reports in the last hour. Try again later.", values };
    }
    if (isApiError(error, "NOT_FOUND")) {
      return { error: "We couldn't find this listing. Reload the page and try again.", values };
    }
    if (isApiError(error, "VALIDATION_FAILED")) {
      const msg = error.fields?.details ?? error.fields?.reason ?? error.message;
      return { error: msg, values };
    }
    if (error instanceof ApiError) {
      return { error: "We couldn't send your report just now. Wait a moment, then try again.", values };
    }
    throw error;
  }
  return { sent: true };
}

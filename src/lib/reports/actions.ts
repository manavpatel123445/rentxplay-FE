"use server";

import { headers } from "next/headers";
import { getSession } from "@/lib/auth/session";
import { ApiError } from "@/lib/api/client";
import { getItem } from "@/lib/data/items";
import { allow } from "@/lib/rate-limit";
import { MAX_REPORT_DETAILS, isReportReason, type ReportState } from "./reasons";

/** Per account: enough for a real problem, too few to flood the review queue (S21). */
const REPORTS_PER_HOUR = 5;
/** Per network: stops one client from rotating demo accounts to get round the per-account limit. */
const REPORTS_PER_IP_PER_HOUR = 20;
const HOUR_MS = 60 * 60 * 1000;

export async function reportListing(_prev: ReportState, formData: FormData): Promise<ReportState> {
  // Reports need an account, so each one is tied to someone and can be limited.
  const user = await getSession();
  if (!user) return { error: "Log in to report a listing. It keeps reports tied to real renters." };

  const itemId = formData.get("itemId");
  const reason = formData.get("reason");
  const rawDetails = formData.get("details");
  const details = typeof rawDetails === "string" ? rawDetails.trim() : "";
  const values = { reason: typeof reason === "string" ? reason : undefined, details };

  let found: boolean;
  try {
    found = typeof itemId === "string" && (await getItem(itemId)) !== null;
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

  // The first x-forwarded-for entry is the client as seen by the hosting platform's proxy. Only
  // trust it behind such a proxy (Vercel and similar set it); without one there's no header to use.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  const overLimit =
    !allow(`report:${user.email}`, REPORTS_PER_HOUR, HOUR_MS) ||
    (ip !== undefined && ip !== "" && !allow(`report-ip:${ip}`, REPORTS_PER_IP_PER_HOUR, HOUR_MS));
  if (overLimit) {
    return { error: "You've sent several reports in the last hour. Try again later.", values };
  }

  // TODO(API): POST /items/:id/reports, also rate-limited per IP there. Nothing is stored in the demo.
  return { sent: true };
}

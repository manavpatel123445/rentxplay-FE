import { NextResponse } from "next/server";
import { ApiError, authedApi } from "@/lib/api/client";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_COUNT = 8;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * POST /api/uploads/item-photos: validates the requested photo slots and forwards to the API's
 * signed upload endpoint (Cloudinary POST fields or S3 pre-signed PUT URLs). Tokens stay server-only.
 */
export async function POST(request: Request) {
  // Route Handlers get no Origin check (Server Actions do). Only our own pages may ask for grants:
  // JSON (a plain HTML form can't send it without a CORS preflight, which this route never allows),
  // and not from another site or subdomain when the browser says where the request came from.
  const fetchSite = request.headers.get("sec-fetch-site");
  const isJson = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() === "application/json";
  if (!isJson || (fetchSite !== null && fetchSite !== "same-origin")) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Upload requests must come from GearLoop." } },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid upload request." } },
      { status: 400 },
    );
  }
  if (!isObject(body) || !Array.isArray(body.contentTypes)) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Choose 1 to 8 JPEG, PNG, or WebP photos." } },
      { status: 400 },
    );
  }

  const contentTypes = body.contentTypes.filter((t): t is string => typeof t === "string");
  const count = typeof body.count === "number" ? body.count : contentTypes.length;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > MAX_COUNT ||
    contentTypes.length !== count ||
    contentTypes.some((t) => !ALLOWED_TYPES.has(t))
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Upload 1 to 8 JPEG, PNG, or WebP photos." } },
      { status: 400 },
    );
  }

  let contentLengths: number[] | undefined;
  if (body.contentLengths !== undefined) {
    if (!Array.isArray(body.contentLengths) || body.contentLengths.length !== count) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Send one file size per photo." } },
        { status: 400 },
      );
    }
    const valid = body.contentLengths.every(
      (size) => typeof size === "number" && Number.isInteger(size) && size >= 1 && size <= MAX_PHOTO_BYTES,
    );
    if (!valid) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Each photo must be 5 MB or smaller." } },
        { status: 400 },
      );
    }
    contentLengths = body.contentLengths.filter((n): n is number => typeof n === "number");
  }

  try {
    const data = await authedApi("/uploads/item-photos", {
      method: "POST",
      body: { count, contentTypes, ...(contentLengths ? { contentLengths } : {}) },
    });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message, fields: error.fields } },
        { status: error.status >= 400 ? error.status : 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "We couldn't prepare photo uploads right now." } },
      { status: 500 },
    );
  }
}

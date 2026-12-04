"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { OwnerPhoto } from "@/lib/lend/types";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTOS = 8;
const MIN_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export type PhotoSlot = {
  localId: string;
  previewUrl: string;
  s3Key?: string;
  width: number | null;
  height: number | null;
  status: "uploading" | "ready" | "error";
  error?: string;
  file?: File;
};

type UploadGrant = {
  uploadUrl: string;
  method: "POST" | "PUT";
  fields?: Record<string, string>;
  s3Key: string;
  contentType: string;
  maxBytes: number;
};

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function parseGrant(raw: unknown): UploadGrant | null {
  if (!isObject(raw)) return null;
  const uploadUrl = typeof raw.uploadUrl === "string" ? raw.uploadUrl : null;
  const method = raw.method === "POST" || raw.method === "PUT" ? raw.method : null;
  const s3Key = typeof raw.s3Key === "string" ? raw.s3Key : null;
  const contentType = typeof raw.contentType === "string" ? raw.contentType : null;
  const maxBytes = typeof raw.maxBytes === "number" ? raw.maxBytes : MAX_PHOTO_BYTES;
  if (!uploadUrl || !method || !s3Key || !contentType) return null;

  let fields: Record<string, string> | undefined;
  if (isObject(raw.fields)) {
    fields = Object.fromEntries(
      Object.entries(raw.fields).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  }
  return { uploadUrl, method, fields, s3Key, contentType, maxBytes };
}

async function readImageDimensions(file: File): Promise<{ width: number | null; height: number | null }> {
  try {
    const bmp = await createImageBitmap(file);
    const size = { width: bmp.width, height: bmp.height };
    bmp.close();
    return size;
  } catch {
    return { width: null, height: null };
  }
}

async function uploadToStorage(file: File, grant: UploadGrant): Promise<{ width: number | null; height: number | null }> {
  if (grant.method === "POST") {
    const formData = new FormData();
    if (grant.fields) {
      for (const [key, value] of Object.entries(grant.fields)) {
        formData.append(key, value);
      }
    }
    formData.append("file", file);
    const res = await fetch(grant.uploadUrl, { method: "POST", body: formData });
    if (!res.ok) throw new Error("Upload failed.");
    try {
      const json: unknown = await res.json();
      if (isObject(json)) {
        const w = typeof json.width === "number" ? Math.round(json.width) : null;
        const h = typeof json.height === "number" ? Math.round(json.height) : null;
        if (w && h) return { width: w, height: h };
      }
    } catch {
      // Ignore response parsing failure if upload succeeded.
    }
    return readImageDimensions(file);
  }

  const res = await fetch(grant.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": grant.contentType },
    body: file,
  });
  if (!res.ok) throw new Error("Upload failed.");
  return readImageDimensions(file);
}

export function initialSlots(photos: OwnerPhoto[]): PhotoSlot[] {
  return photos.map((photo, index) => ({
    localId: photo.id ?? `existing-${index}-${photo.s3Key}`,
    previewUrl: photo.url,
    s3Key: photo.s3Key,
    width: photo.width,
    height: photo.height,
    status: "ready",
  }));
}

export function PhotoUploader({
  slots,
  onChange,
  error,
}: {
  slots: PhotoSlot[];
  onChange: (updater: (prev: PhotoSlot[]) => PhotoSlot[]) => void;
  error?: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [batchError, setBatchError] = useState<string | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  async function requestGrants(files: File[]): Promise<UploadGrant[]> {
    const res = await fetch("/api/uploads/item-photos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        count: files.length,
        contentTypes: files.map((file) => file.type),
        contentLengths: files.map((file) => file.size),
      }),
    });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const msg =
        isObject(body) && isObject(body.error) && typeof body.error.message === "string"
          ? body.error.message
          : "Photo uploads aren't available right now.";
      throw new Error(msg);
    }
    if (!isObject(body) || !Array.isArray(body.data)) {
      throw new Error("The upload service sent an unexpected response.");
    }
    const grants = body.data.map(parseGrant).filter((g): g is UploadGrant => g !== null);
    if (grants.length !== files.length) {
      throw new Error("The upload service sent incomplete upload instructions.");
    }
    return grants;
  }

  async function uploadBatch(targets: { localId: string; file: File }[]) {
    if (targets.length === 0) return;
    setBatchError(null);
    let grants: UploadGrant[];
    try {
      grants = await requestGrants(targets.map((t) => t.file));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start upload.";
      setBatchError(message);
      onChange((prev) =>
        prev.map((slot) =>
          targets.some((t) => t.localId === slot.localId) ? { ...slot, status: "error", error: message } : slot,
        ),
      );
      return;
    }

    await Promise.all(
      targets.map(async ({ localId, file }, index) => {
        const grant = grants[index];
        if (!grant) return;
        try {
          const dims = await uploadToStorage(file, grant);
          onChange((prev) =>
            prev.map((slot) =>
              slot.localId === localId
                ? { ...slot, status: "ready", s3Key: grant.s3Key, width: dims.width, height: dims.height, error: undefined }
                : slot,
            ),
          );
        } catch {
          onChange((prev) =>
            prev.map((slot) =>
              slot.localId === localId ? { ...slot, status: "error", error: "Upload failed. Try again." } : slot,
            ),
          );
        }
      }),
    );
  }

  function handleSelect(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (picked.length === 0) return;

    const remaining = MAX_PHOTOS - slots.length;
    if (remaining <= 0) {
      setBatchError(`You can attach up to ${MAX_PHOTOS} photos.`);
      return;
    }

    const accepted: File[] = [];
    const problems: string[] = [];
    for (const file of picked.slice(0, remaining)) {
      if (!ALLOWED_TYPES.has(file.type)) {
        problems.push(`${file.name}: use JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size < 1 || file.size > MAX_PHOTO_BYTES) {
        problems.push(`${file.name}: must be 5 MB or smaller.`);
        continue;
      }
      accepted.push(file);
    }
    if (picked.length > remaining) {
      problems.push(`Only ${remaining} more ${remaining === 1 ? "photo" : "photos"} can fit (max ${MAX_PHOTOS}).`);
    }
    setBatchError(problems.length > 0 ? problems.join(" ") : null);
    if (accepted.length === 0) return;

    const newSlots: PhotoSlot[] = accepted.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.add(previewUrl);
      return {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        previewUrl,
        width: null,
        height: null,
        status: "uploading",
        file,
      };
    });

    onChange((prev) => [...prev, ...newSlots]);
    void uploadBatch(
      newSlots.flatMap((slot) => (slot.file ? [{ localId: slot.localId, file: slot.file }] : [])),
    );
  }

  function retrySlot(slot: PhotoSlot) {
    if (!slot.file) return;
    const file = slot.file;
    onChange((prev) =>
      prev.map((entry) => (entry.localId === slot.localId ? { ...entry, status: "uploading", error: undefined } : entry)),
    );
    void uploadBatch([{ localId: slot.localId, file }]);
  }

  function removeSlot(localId: string) {
    onChange((prev) => {
      const target = prev.find((s) => s.localId === localId);
      if (target && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((s) => s.localId !== localId);
    });
  }

  function moveSlot(index: number, delta: -1 | 1) {
    onChange((prev) => {
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const current = copy[index];
      const swap = copy[nextIndex];
      if (!current || !swap) return prev;
      copy[index] = swap;
      copy[nextIndex] = current;
      return copy;
    });
  }

  const readyCount = slots.filter((s) => s.status === "ready").length;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">
          Photos ({MIN_PHOTOS} to {MAX_PHOTOS})
        </label>
        <p className="font-mono text-xs text-ink-soft">
          {readyCount} of {MAX_PHOTOS} ready
        </p>
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        First photo is your cover image. JPEG, PNG, or WebP, up to 5 MB each.
      </p>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={handleSelect}
        className="sr-only"
      />

      {slots.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {slots.map((slot, index) => (
            <li key={slot.localId} className="rounded-card border border-rule bg-card p-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-plate">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={slot.previewUrl} alt={`Listing photo ${index + 1}`} className="size-full object-cover" />
                {index === 0 && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-tag px-2 py-0.5 text-code font-semibold text-ink">
                    Cover
                  </span>
                )}
                {slot.status === "uploading" && (
                  <span className="absolute inset-x-1.5 bottom-1.5 rounded-card bg-ink/85 px-2 py-0.5 text-center text-code font-medium text-paper">
                    Uploading…
                  </span>
                )}
              </div>
              {slot.error && <p className="mt-1.5 text-xs font-medium text-booked-ink">{slot.error}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveSlot(index, -1)}
                    aria-label={`Move photo ${index + 1} earlier`}
                    className="grid size-7 place-items-center rounded-full border border-rule text-xs hover:border-ink disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={index === slots.length - 1}
                    onClick={() => moveSlot(index, 1)}
                    aria-label={`Move photo ${index + 1} later`}
                    className="grid size-7 place-items-center rounded-full border border-rule text-xs hover:border-ink disabled:opacity-30"
                  >
                    →
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {slot.status === "error" && slot.file && (
                    <button
                      type="button"
                      onClick={() => retrySlot(slot)}
                      className="rounded-full px-2 py-1 text-xs font-semibold text-action hover:bg-action-wash"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeSlot(slot.localId)}
                    aria-label={`Remove photo ${index + 1}`}
                    className="rounded-full px-2 py-1 text-xs font-medium text-booked-ink hover:bg-booked-wash"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={slots.length >= MAX_PHOTOS}
          onClick={() => inputRef.current?.click()}
        >
          {slots.length === 0 ? "Choose photos" : "Add more photos"}
        </Button>
        {readyCount < MIN_PHOTOS && (
          <span className="text-xs text-ink-soft">
            Add {MIN_PHOTOS - readyCount} more {MIN_PHOTOS - readyCount === 1 ? "photo" : "photos"} to continue.
          </span>
        )}
      </div>

      {(batchError || error) && (
        <p role="alert" className={cn("mt-2 text-sm font-medium text-booked-ink")}>
          {batchError ?? error}
        </p>
      )}
    </div>
  );
}

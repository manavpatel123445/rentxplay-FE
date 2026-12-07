"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { FormError, TextField } from "@/components/auth/text-field";
import { Button, ButtonLink } from "@/components/ui/button";
import { fieldBox } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import type { ApiCategory, ApiCategoryGroup } from "@/lib/data/categories";
import { AREA_CENTRES, CITY_CENTRE } from "@/lib/geo";
import { createListingAction, updateListingAction } from "@/lib/lend/actions";
import {
  CONDITION_LABELS,
  type ListingCondition,
  type ListingFormResult,
  type ListingPayload,
  type OwnerItem,
} from "@/lib/lend/types";
import { formatINR } from "@/lib/format";
import { MAX_RENTAL_DAYS, tierSavingPercent, type RateGuide } from "@/lib/pricing";
import { PhotoUploader, initialSlots, type PhotoSlot } from "./photo-uploader";

const AREAS = Object.keys(AREA_CENTRES);

function findCategory(groups: ApiCategoryGroup[], categoryId: string): ApiCategory | undefined {
  for (const g of groups) {
    const match = g.categories.find((c) => c.id === categoryId);
    if (match) return match;
  }
  return undefined;
}

function toSpecInputs(initial?: OwnerItem): Record<string, string | boolean> {
  if (!initial) return {};
  const out: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(initial.specs)) {
    if (typeof v === "boolean") out[k] = v;
    else out[k] = String(v);
  }
  return out;
}

function rupeesText(paise: number | null | undefined, fallback = ""): string {
  if (paise === null || paise === undefined) return fallback;
  return String(Math.round(paise / 100));
}

function parseWholeRupees(raw: string): number | null {
  // Blank is "not filled in", not ₹0 (Number("") is 0).
  if (raw.trim() === "") return null;
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function ListingForm({
  groups,
  initial,
  rateGuides = {},
}: {
  groups: ApiCategoryGroup[];
  initial?: OwnerItem;
  /** What owners charge per category slug on live listings, for the price suggestion. */
  rateGuides?: Record<string, RateGuide>;
}) {
  const id = useId();
  const router = useRouter();
  const firstCategory = groups[0]?.categories[0];

  const [title, setTitle] = useState(initial?.title ?? "");
  const [categoryId, setCategoryId] = useState(initial?.category.id ?? firstCategory?.id ?? "");
  const [condition, setCondition] = useState<ListingCondition>(initial?.condition ?? "like_new");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [inTheBoxText, setInTheBoxText] = useState(initial?.inTheBox.join("\n") ?? "");
  const [specValues, setSpecValues] = useState<Record<string, string | boolean>>(() => toSpecInputs(initial));

  const [oneDay, setOneDay] = useState(rupeesText(initial?.pricesPaise.oneDay));
  const [threePlus, setThreePlus] = useState(rupeesText(initial?.pricesPaise.threePlus));
  const [sevenPlus, setSevenPlus] = useState(rupeesText(initial?.pricesPaise.sevenPlus));
  const [deposit, setDeposit] = useState(rupeesText(initial?.depositPaise));
  const [minDays, setMinDays] = useState(String(initial?.minDays ?? 1));
  const [maxDays, setMaxDays] = useState(String(initial?.maxDays ?? MAX_RENTAL_DAYS));

  const [offersDelivery, setOffersDelivery] = useState(initial ? initial.deliveryFeePaise !== null : false);
  const [deliveryFee, setDeliveryFee] = useState(rupeesText(initial?.deliveryFeePaise, "100"));
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(String(initial?.deliveryRadiusKm ?? 8));

  const [area, setArea] = useState(initial?.area ?? AREAS[0] ?? "Satellite");
  const initialCentre = initial?.location ?? AREA_CENTRES[initial?.area ?? AREAS[0] ?? "Satellite"] ?? CITY_CENTRE;
  const [location, setLocation] = useState(initialCentre);
  const [locating, setLocating] = useState(false);
  const [locateNote, setLocateNote] = useState<string | null>(null);
  const [pickupInstructions, setPickupInstructions] = useState(initial?.pickupInstructions ?? "");

  const [slots, setSlots] = useState<PhotoSlot[]>(() => (initial ? initialSlots(initial.photos) : []));
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ListingFormResult>({});

  const selectedCategory = findCategory(groups, categoryId);
  const guide = selectedCategory ? rateGuides[selectedCategory.slug] : undefined;
  const oneNum = Number(oneDay);
  const threeNum = Number(threePlus);
  const sevenNum = Number(sevenPlus);
  const threeSaving = Number.isFinite(oneNum) && Number.isFinite(threeNum) ? tierSavingPercent(oneNum, threeNum) : 0;
  const sevenSaving = Number.isFinite(oneNum) && Number.isFinite(sevenNum) ? tierSavingPercent(oneNum, sevenNum) : 0;

  const readyPhotos = slots.filter((s) => s.status === "ready" && Boolean(s.s3Key));
  const uploadingCount = slots.filter((s) => s.status === "uploading").length;
  const hasPhotoErrors = slots.some((s) => s.status === "error");

  function handleAreaChange(nextArea: string) {
    setArea(nextArea);
    const centre = AREA_CENTRES[nextArea];
    if (centre) setLocation(centre);
  }

  function useCurrentCoordinates() {
    if (!("geolocation" in navigator)) {
      setLocateNote("Browser location isn't available here. Using your chosen area centre.");
      return;
    }
    setLocating(true);
    setLocateNote(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ lat: Number(coords.latitude.toFixed(5)), lng: Number(coords.longitude.toFixed(5)) });
        setLocating(false);
        setLocateNote("Updated pickup coordinates from this device (never shown publicly).");
      },
      () => {
        setLocating(false);
        setLocateNote("Couldn't read device location. Using the chosen area's centre.");
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!navigator.onLine) {
      setResult({ error: "You're offline, so this didn't save. Check your connection, then try again." });
      return;
    }

    const fields: Record<string, string> = {};
    if (title.trim().length < 5) fields.title = "Use at least 5 characters.";
    if (!categoryId) fields.categoryId = "Choose a category.";
    if (description.trim().length < 10) fields.description = "Write at least 10 characters about the item.";

    const p1 = parseWholeRupees(oneDay);
    const p3 = parseWholeRupees(threePlus);
    const p7 = parseWholeRupees(sevenPlus);
    const dep = parseWholeRupees(deposit);
    if (p1 === null || p1 <= 0) fields["pricesPaise.oneDay"] = "Enter a daily rate above ₹0.";
    if (p3 === null || p3 <= 0) fields["pricesPaise.threePlus"] = "Enter a 3+ day rate above ₹0.";
    else if (p1 !== null && p3 > p1) fields["pricesPaise.threePlus"] = "3+ day rate can't exceed the 1-day rate.";
    if (p7 === null || p7 <= 0) fields["pricesPaise.sevenPlus"] = "Enter a 7+ day rate above ₹0.";
    else if (p3 !== null && p7 > p3) fields["pricesPaise.sevenPlus"] = "7+ day rate can't exceed the 3+ day rate.";
    if (dep === null) fields.depositPaise = "Enter a deposit amount (₹0 or more).";

    const minD = Number(minDays);
    const maxD = Number(maxDays);
    if (!Number.isInteger(minD) || minD < 1 || minD > MAX_RENTAL_DAYS) fields.minDays = `Enter 1 to ${MAX_RENTAL_DAYS} days.`;
    if (!Number.isInteger(maxD) || maxD < 1 || maxD > MAX_RENTAL_DAYS) fields.maxDays = `Enter 1 to ${MAX_RENTAL_DAYS} days.`;
    else if (Number.isInteger(minD) && maxD < minD) fields.maxDays = "Maximum days must be at least minimum days.";

    let delivery: ListingPayload["delivery"] = null;
    if (offersDelivery) {
      const fee = parseWholeRupees(deliveryFee);
      const rad = Number(deliveryRadiusKm);
      if (fee === null) fields["delivery.feePaise"] = "Enter a delivery fee (₹0 or more).";
      if (!Number.isInteger(rad) || rad < 1 || rad > 50) fields["delivery.radiusKm"] = "Enter 1 to 50 km.";
      if (fee !== null && Number.isInteger(rad)) delivery = { feePaise: fee, radiusKm: rad };
    }

    if (uploadingCount > 0) fields.photos = "Wait for all selected photos to finish uploading.";
    else if (hasPhotoErrors) fields.photos = "Retry or remove failed photos before continuing.";
    else if (readyPhotos.length < 3 || readyPhotos.length > 8) fields.photos = "Add 3 to 8 photos.";

    const specs: Record<string, string | number | boolean> = {};
    for (const field of selectedCategory?.specSchema ?? []) {
      const raw = specValues[field.key];
      if (field.type === "boolean") {
        if (typeof raw === "boolean") specs[field.key] = raw;
      } else if (field.type === "number") {
        if (typeof raw === "string" && raw.trim() !== "") {
          const parsed = Number(raw.trim());
          if (!Number.isFinite(parsed)) fields[`specs.${field.key}`] = "Enter a number.";
          else specs[field.key] = parsed;
        }
      } else if (typeof raw === "string" && raw.trim() !== "") {
        specs[field.key] = raw.trim();
      }
    }

    if (Object.keys(fields).length > 0 || p1 === null || p3 === null || p7 === null || dep === null) {
      setResult({ error: "Check the highlighted fields.", fields });
      return;
    }

    const payload: ListingPayload = {
      title: title.trim(),
      categoryId,
      description: description.trim(),
      inTheBox: inTheBoxText
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20),
      condition,
      specs,
      pricesPaise: { oneDay: p1, threePlus: p3, sevenPlus: p7 },
      depositPaise: dep,
      delivery,
      minDays: minD,
      maxDays: maxD,
      area: area.trim(),
      location,
      pickupInstructions: pickupInstructions.trim() || null,
      photos: readyPhotos.flatMap((slot) =>
        slot.s3Key ? [{ s3Key: slot.s3Key, width: slot.width, height: slot.height }] : [],
      ),
    };

    setSubmitting(true);
    setResult({});
    try {
      const photosChanged =
        !initial ||
        payload.photos.length !== initial.photos.length ||
        payload.photos.some((p, index) => p.s3Key !== initial.photos[index]?.s3Key);
      const outcome = initial
        ? await updateListingAction(initial.id, payload, photosChanged)
        : await createListingAction(payload);
      if (outcome.ok) {
        router.push(initial ? "/lend?saved=1" : "/lend?created=1");
        router.refresh();
        return;
      }
      setResult(outcome);
    } catch {
      // The action call itself failed (connection dropped, server restarting): say so, keep the form.
      setResult({ error: "We couldn't save your listing just now. Check your connection, then try again." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {initial && (initial.status === "live" || initial.status === "paused" || initial.status === "rejected") && (
        <p className="rounded-card border border-tag bg-tag-wash px-4 py-3 text-sm">
          Updating the title, category, description, condition, specs, what&apos;s in the box, or photos sends this
          listing back for review before it goes live.
        </p>
      )}

      {groups.length === 0 && (
        <FormError message="Categories couldn't be loaded right now. Wait a moment, then reload the page." />
      )}

      <section aria-labelledby={`${id}-details`} className="space-y-5 rounded-card border border-rule bg-card p-5">
        <h2 id={`${id}-details`} className="type-semi text-2xl font-extrabold">
          Item details
        </h2>

        <TextField
          id={`${id}-title`}
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sony A7 III camera kit"
          maxLength={80}
          error={result.fields?.title}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-category`} className="text-sm font-semibold">
              Category
            </label>
            <select
              id={`${id}-category`}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={cn(fieldBox(Boolean(result.fields?.categoryId)), "mt-1.5 block h-14 w-full px-4 text-base text-ink focus-visible:outline-none!")}
            >
              {groups.map((group) => (
                <optgroup key={group.slug} label={group.name}>
                  {group.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {result.fields?.categoryId && (
              <p className="mt-1.5 text-sm font-medium text-booked-ink">{result.fields.categoryId}</p>
            )}
          </div>

          <div>
            <label htmlFor={`${id}-condition`} className="text-sm font-semibold">
              Condition
            </label>
            <select
              id={`${id}-condition`}
              value={condition}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "like_new" || v === "good" || v === "fair") setCondition(v);
              }}
              className={cn(fieldBox(), "mt-1.5 block h-14 w-full px-4 text-base text-ink focus-visible:outline-none!")}
            >
              {(Object.entries(CONDITION_LABELS) as [ListingCondition, string][]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedCategory?.rulesNote && (
          <p className="rounded-card bg-plate px-3 py-2 text-sm text-ink-soft">{selectedCategory.rulesNote}</p>
        )}

        <div>
          <label htmlFor={`${id}-description`} className="text-sm font-semibold">
            Description
          </label>
          <textarea
            id={`${id}-description`}
            rows={4}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share what condition it's in, any tips for first-time users, and what shoots or occasions it suits."
            className={cn(
              fieldBox(Boolean(result.fields?.description)),
              "mt-1.5 block w-full px-4 py-3 text-base text-ink focus-visible:outline-none!",
            )}
          />
          {result.fields?.description && (
            <p className="mt-1.5 text-sm font-medium text-booked-ink">{result.fields.description}</p>
          )}
        </div>

        <div>
          <label htmlFor={`${id}-box`} className="text-sm font-semibold">
            In the box <span className="font-normal text-ink-soft">(one item per line or comma-separated)</span>
          </label>
          <textarea
            id={`${id}-box`}
            rows={3}
            value={inTheBoxText}
            onChange={(e) => setInTheBoxText(e.target.value)}
            placeholder={"Camera body\n28-70mm lens\n2 batteries + charger"}
            className={cn(fieldBox(Boolean(result.fields?.inTheBox)), "mt-1.5 block w-full px-4 py-3 text-sm text-ink focus-visible:outline-none!")}
          />
          {result.fields?.inTheBox && (
            <p className="mt-1.5 text-sm font-medium text-booked-ink">{result.fields.inTheBox}</p>
          )}
        </div>

        {selectedCategory && selectedCategory.specSchema.length > 0 && (
          <div className="border-t border-rule pt-4">
            <h3 className="text-sm font-semibold">Specifications for {selectedCategory.name}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {selectedCategory.specSchema.map((field) => {
                const err = result.fields?.[`specs.${field.key}`];
                const current = specValues[field.key];
                if (field.type === "boolean") {
                  return (
                    <label key={field.key} className="flex min-h-11 items-center gap-3 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={current === true}
                        onChange={(e) => setSpecValues((prev) => ({ ...prev, [field.key]: e.target.checked }))}
                        className="size-4 accent-action"
                      />
                      {field.label}
                    </label>
                  );
                }
                return (
                  <TextField
                    key={field.key}
                    id={`${id}-spec-${field.key}`}
                    label={field.label}
                    type={field.type === "number" ? "number" : "text"}
                    value={typeof current === "string" ? current : ""}
                    onChange={(e) => setSpecValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    error={err}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby={`${id}-photos`} className="rounded-card border border-rule bg-card p-5">
        <h2 id={`${id}-photos`} className="sr-only">
          Photos
        </h2>
        <PhotoUploader slots={slots} onChange={setSlots} error={result.fields?.photos} />
      </section>

      <section aria-labelledby={`${id}-pricing`} className="space-y-5 rounded-card border border-rule bg-card p-5">
        <h2 id={`${id}-pricing`} className="type-semi text-2xl font-extrabold">
          Pricing and deposit
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            id={`${id}-p1`}
            label="1-day rate"
            type="number"
            min={1}
            leading="₹"
            value={oneDay}
            onChange={(e) => setOneDay(e.target.value)}
            error={result.fields?.["pricesPaise.oneDay"]}
          />
          <TextField
            id={`${id}-p3`}
            label="3+ day rate (per day)"
            type="number"
            min={1}
            leading="₹"
            value={threePlus}
            onChange={(e) => setThreePlus(e.target.value)}
            hint={threeSaving > 0 ? `−${threeSaving}% per day vs. 1-day rate` : undefined}
            error={result.fields?.["pricesPaise.threePlus"]}
          />
          <TextField
            id={`${id}-p7`}
            label="7+ day rate (per day)"
            type="number"
            min={1}
            leading="₹"
            value={sevenPlus}
            onChange={(e) => setSevenPlus(e.target.value)}
            hint={sevenSaving > 0 ? `−${sevenSaving}% per day vs. 1-day rate` : undefined}
            error={result.fields?.["pricesPaise.sevenPlus"]}
          />
        </div>

        {guide && selectedCategory && (
          <RateSuggestion
            guide={guide}
            name={selectedCategory.name}
            oneDay={Number(oneDay)}
            onUse={() => {
              setOneDay(String(guide.oneDay.typical));
              setThreePlus(String(guide.threePlus.typical));
              setSevenPlus(String(guide.sevenPlus.typical));
            }}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            id={`${id}-deposit`}
            label="Refundable deposit"
            type="number"
            min={0}
            leading="₹"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            error={result.fields?.depositPaise}
          />
          <TextField
            id={`${id}-min-days`}
            label="Minimum days"
            type="number"
            min={1}
            max={30}
            value={minDays}
            onChange={(e) => setMinDays(e.target.value)}
            error={result.fields?.minDays}
          />
          <TextField
            id={`${id}-max-days`}
            label="Maximum days"
            type="number"
            min={1}
            max={30}
            value={maxDays}
            onChange={(e) => setMaxDays(e.target.value)}
            error={result.fields?.maxDays}
          />
        </div>
      </section>

      <section aria-labelledby={`${id}-handover`} className="space-y-5 rounded-card border border-rule bg-card p-5">
        <h2 id={`${id}-handover`} className="type-semi text-2xl font-extrabold">
          Pickup and delivery
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-area`} className="text-sm font-semibold">
              Neighbourhood in Ahmedabad
            </label>
            <select
              id={`${id}-area`}
              value={area}
              onChange={(e) => handleAreaChange(e.target.value)}
              className={cn(fieldBox(Boolean(result.fields?.area)), "mt-1.5 block h-14 w-full px-4 text-base text-ink focus-visible:outline-none!")}
            >
              {AREAS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {result.fields?.area && <p className="mt-1.5 text-sm font-medium text-booked-ink">{result.fields.area}</p>}
          </div>

          <div className="flex flex-col justify-end">
            <Button type="button" variant="secondary" size="sm" loading={locating} onClick={useCurrentCoordinates}>
              {locating ? "Checking location…" : "Use current coordinates for delivery radius"}
            </Button>
            <p className="mt-1.5 text-xs text-ink-soft">
              {locateNote ?? `Currently anchored near ${area} (${location.lat.toFixed(3)}, ${location.lng.toFixed(3)}).`}
            </p>
          </div>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={offersDelivery}
            onChange={(e) => setOffersDelivery(e.target.checked)}
            className="size-4 accent-action"
          />
          I can deliver this item within a radius
        </label>

        {offersDelivery && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id={`${id}-delivery-fee`}
              label="Delivery fee"
              type="number"
              min={0}
              leading="₹"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              error={result.fields?.["delivery.feePaise"]}
            />
            <TextField
              id={`${id}-delivery-radius`}
              label="Max delivery distance (km)"
              type="number"
              min={1}
              max={50}
              value={deliveryRadiusKm}
              onChange={(e) => setDeliveryRadiusKm(e.target.value)}
              error={result.fields?.["delivery.radiusKm"]}
            />
          </div>
        )}

        <div>
          <label htmlFor={`${id}-instructions`} className="text-sm font-semibold">
            Pickup instructions <span className="font-normal text-ink-soft">(shared only after a booking is paid)</span>
          </label>
          <textarea
            id={`${id}-instructions`}
            rows={2}
            maxLength={500}
            value={pickupInstructions}
            onChange={(e) => setPickupInstructions(e.target.value)}
            placeholder="e.g. Meet at the main gate near Star Bazaar between 10 am and 8 pm."
            className={cn(
              fieldBox(Boolean(result.fields?.pickupInstructions)),
              "mt-1.5 block w-full px-4 py-3 text-sm text-ink focus-visible:outline-none!",
            )}
          />
          {result.fields?.pickupInstructions && (
            <p className="mt-1.5 text-sm font-medium text-booked-ink">{result.fields.pickupInstructions}</p>
          )}
        </div>
      </section>

      <FormError message={result.error} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" loading={submitting} disabled={groups.length === 0 || readyPhotos.length < 3 || uploadingCount > 0}>
          {submitting
            ? initial
              ? "Saving changes…"
              : "Submitting listing…"
            : initial
              ? "Save changes"
              : "Submit for review"}
        </Button>
        <ButtonLink href="/lend" variant="quiet">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}

/**
 * What other owners charge in this category, so a new owner doesn't price far too high or too low.
 * `oneDay` is the owner's own 1-day rate as typed (NaN or 0 when empty).
 */
function RateSuggestion({ guide, name, oneDay, onUse }: { guide: RateGuide; name: string; oneDay: number; onUse: () => void }) {
  const { low, typical, high } = guide.oneDay;
  const spread = low === high ? formatINR(low) : `${formatINR(low)} to ${formatINR(high)}`;
  const typed = Number.isFinite(oneDay) && oneDay > 0;
  const compare = !typed
    ? null
    : oneDay > high
      ? `Your 1-day rate is above every ${name.toLowerCase()} listing. Renters may pick a cheaper one.`
      : oneDay < low
        ? `Your 1-day rate is below every ${name.toLowerCase()} listing. You could charge more.`
        : null;
  return (
    <div className="rounded-card border border-rule bg-paper p-4 text-sm" aria-live="polite">
      <p>
        <span className="font-semibold">{name} on GearLoop:</span>{" "}
        <span className="text-ink-soft">
          {spread} for a day, most at {formatINR(typical)}. Typical for 3+ days: {formatINR(guide.threePlus.typical)} a
          day; 7+ days: {formatINR(guide.sevenPlus.typical)} a day. From {guide.count}{" "}
          {guide.count === 1 ? "listing" : "listings"}.
        </span>
      </p>
      {compare && <p className="mt-2 font-medium text-booked-ink">{compare}</p>}
      <Button type="button" variant="secondary" size="sm" onClick={onUse} className="mt-3">
        Use typical rates
      </Button>
    </div>
  );
}

"use client";

import { useMemo, useSyncExternalStore } from "react";
import { addDays, localTodayISO } from "@/lib/dates";
import { rentalDays } from "@/lib/pricing";

/**
 * The rental dates this device last chose, shared across the web app: the search bar and booking
 * calendar write them; home, category pages, cards and item pages read them so prices and
 * availability reflect the renter's dates everywhere.
 */
const STORAGE_KEY = "gearloop:dates";
/** Fired in this tab when saved dates change; other tabs hear the browser's own `storage` event. */
const CHANGE_EVENT = "gearloop:dates-change";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RENTAL_DAYS = 30;
const BOOKING_HORIZON_DAYS = 180;

export type SavedDates = { from: string; to: string };

function parse(raw: string | null, today: string): SavedDates | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const from = "from" in value && typeof value.from === "string" ? value.from : "";
    const to = "to" in value && typeof value.to === "string" ? value.to : "";
    if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) return null;
    const days = rentalDays(from, to);
    if (!days || days > MAX_RENTAL_DAYS) return null;
    if (from < today || to > addDays(today, BOOKING_HORIZON_DAYS)) return null;
    return { from, to };
  } catch {
    return null;
  }
}

function rawValue() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readSavedDates(): SavedDates | null {
  return parse(rawValue(), localTodayISO());
}

/** Saves (or clears, with null) the dates and tells every reader on the page. */
export function writeSavedDates(saved: SavedDates | null) {
  try {
    if (saved) localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or storage full: the choice just isn't remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Remembered dates, kept in sync live. Null on the server and before anything is chosen. */
export function useSavedDates(): SavedDates | null {
  const raw = useSyncExternalStore(subscribe, rawValue, () => null);
  return useMemo(() => (raw ? parse(raw, localTodayISO()) : null), [raw]);
}

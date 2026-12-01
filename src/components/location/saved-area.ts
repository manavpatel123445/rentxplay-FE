"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * The area this device last chose (by "Use my location" or from the list), shared across the web
 * app: the search bar writes it, item cards and pages read it to show distances. Only the area
 * name is stored, never coordinates.
 */
const STORAGE_KEY = "gearloop:area";
/** Fired in this tab when the area changes; other tabs hear the browser's own `storage` event. */
const CHANGE_EVENT = "gearloop:area-change";

export type SavedArea = { name: string; fromLocation: boolean };

function parse(raw: string | null): SavedArea | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object" && "name" in value && typeof value.name === "string") {
      return { name: value.name, fromLocation: "fromLocation" in value && value.fromLocation === true };
    }
  } catch {
    // Unreadable value: treat as no saved area.
  }
  return null;
}

function rawValue() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function readSavedArea(): SavedArea | null {
  return parse(rawValue());
}

/** Saves (or clears, with null) the area and tells every reader on the page. */
export function writeSavedArea(saved: SavedArea | null) {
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

/** The saved area, kept in sync live. Null on the server and before anything is chosen. */
export function useSavedArea(): SavedArea | null {
  const raw = useSyncExternalStore(subscribe, rawValue, () => null);
  return useMemo(() => parse(raw), [raw]);
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { readSavedArea, writeSavedArea } from "@/components/location/saved-area";
import { nearestArea } from "@/lib/geo";

export type LocateStatus = "idle" | "locating" | "found" | "denied" | "outside" | "unavailable";

/** The saved area, if it is still one of the listed areas. */
function readSaved(areas: string[]) {
  const saved = readSavedArea();
  return saved && areas.includes(saved.name) ? saved : null;
}

/**
 * Picks the renter's area. On load it restores the area this device used last; if there is none
 * and the person has already allowed location for GearLoop, it finds the nearest area silently.
 * It never asks for location on its own: `locate()` runs only when the person taps "Use my location".
 */
export function useLocationArea(
  areas: string[],
  /**
   * The area the page already shows (e.g. /search?area=…). When given, even as null for "anywhere",
   * it wins: nothing is restored or detected, so the field always matches the results on screen.
   */
  fixed?: string | null,
) {
  const [area, setArea] = useState<string | null>(fixed ?? null);
  const [nearYou, setNearYou] = useState<string | null>(null);
  const [status, setStatus] = useState<LocateStatus>("idle");
  const areasKey = areas.join("|");

  /** Asks the browser for a coarse position and picks the nearest area. `onFound` runs after a match. */
  const locate = useCallback((onFound?: (area: string) => void) => {
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    setStatus("locating");
    const found = ({ coords }: GeolocationPosition) => {
        const near = nearestArea({ lat: coords.latitude, lng: coords.longitude }, areasKey.split("|"));
        if (!near) {
          setStatus("outside");
          return;
        }
        setArea(near.area);
        setNearYou(near.area);
        setStatus("found");
        writeSavedArea({ name: near.area, fromLocation: true });
        onFound?.(near.area);
    };
    const failed = (error: GeolocationPositionError) => setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
    navigator.geolocation.getCurrentPosition(
      found,
      (error) => {
        if (error.code === error.PERMISSION_DENIED) return failed(error);
        // The quick, coarse fix failed (no Wi-Fi position, or it timed out): ask once more for a
        // precise one, which can use GPS or a fresh Wi-Fi scan, before giving up.
        navigator.geolocation.getCurrentPosition(found, failed, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
      },
      // Neighbourhood-level is all we need: coarse, quick, and a recent fix is fine.
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 10 * 60_000 },
    );
  }, [areasKey]);

  // Restore or auto-detect once, after mount (localStorage and location exist only in the browser).
  const restore = fixed === undefined;
  useEffect(() => {
    if (!restore) return;
    const saved = readSaved(areasKey.split("|"));
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser storage after hydration
      setArea(saved.name);
      if (saved.fromLocation) setNearYou(saved.name);
      return;
    }
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => {
        if (permission.state === "granted") locate();
      })
      .catch(() => {});
  }, [areasKey, locate, restore]);

  /** A manual pick from the list (null = anywhere). Remembered for next time. */
  const choose = useCallback((name: string | null) => {
    setArea(name);
    writeSavedArea(name ? { name, fromLocation: false } : null);
  }, []);

  return { area, nearYou, status, locate, choose };
}

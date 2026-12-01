"use client";

import { formatKm } from "@/lib/format";
import { areaDistanceKm } from "@/lib/geo";
import { useSavedArea } from "./saved-area";

/**
 * How far an item's area is from the renter's chosen area: "3.4 km from you" (found by location),
 * "3.4 km from Bodakdev" (picked from the list), or "Near you" for the same area. Before an area is
 * chosen it shows `fallbackKm` ("2.1 km away"), the distance the "Nearest" sort uses without one.
 * Straight-line between area centres: an estimate until the API's nearby search (FR-12).
 */
export function ItemDistance({
  area,
  afterComma,
  fallbackKm,
}: {
  area: string;
  afterComma?: boolean;
  /** The listing's own distance, shown while no area is saved. */
  fallbackKm?: number;
}) {
  const saved = useSavedArea();
  if (!saved && fallbackKm === undefined) return null;

  let phrase: string;
  if (!saved) {
    phrase = `${formatKm(fallbackKm ?? 0)} away`;
  } else if (saved.name === area) {
    phrase = saved.fromLocation ? "Near you" : "In your area";
  } else {
    const km = areaDistanceKm(saved.name, area);
    if (km === null) return null;
    phrase = `${formatKm(km)} from ${saved.fromLocation ? "you" : saved.name}`;
  }

  return <>{afterComma ? `, ${phrase[0].toLowerCase()}${phrase.slice(1)}` : phrase}</>;
}

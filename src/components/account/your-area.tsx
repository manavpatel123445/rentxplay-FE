"use client";

import Link from "next/link";
import { useSavedArea } from "@/components/location/saved-area";
import { PinIcon } from "@/components/ui/icons";

/**
 * The area this device uses for distances and "Nearest" (saved in the browser by the search bar).
 * It lives on the device, not the account, so it is read here on the client.
 */
export function YourArea() {
  const saved = useSavedArea();
  return (
    <div className="flex items-start gap-3">
      <PinIcon className="mt-0.5 size-5 shrink-0 text-ink-soft" />
      <div className="min-w-0 flex-1">
        {saved ? (
          <>
            <p className="font-semibold">{saved.name}</p>
            <p className="text-sm text-ink-soft">
              {saved.fromLocation ? "Found from your location on this device." : "Picked on this device."} Items show
              how far they are from here.
            </p>
          </>
        ) : (
          <>
            <p className="font-semibold">Not set</p>
            <p className="text-sm text-ink-soft">Pick an area in the search bar to see how far each item is.</p>
          </>
        )}
      </div>
      <Link href="/search" className="shrink-0 text-sm font-semibold text-action hover:underline">
        {saved ? "Change" : "Pick area"}
      </Link>
    </div>
  );
}

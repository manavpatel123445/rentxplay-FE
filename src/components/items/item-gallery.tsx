"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Item } from "@/lib/types";
import { ItemImage } from "./item-image";

/**
 * Item photo viewer: shows the cover photo on load, plus clickable thumbnails when the owner
 * uploaded more than one photo.
 */
export function ItemGallery({ item, eager }: { item: Pick<Item, "id" | "title" | "photoUrl" | "photos">; eager?: boolean }) {
  const photos = item.photos.length > 0 ? item.photos : item.photoUrl ? [item.photoUrl] : [];
  const [selected, setSelected] = useState(0);
  const activeUrl = photos[selected] ?? item.photoUrl;

  return (
    <div>
      <ItemImage item={{ id: item.id, title: item.title, photoUrl: activeUrl }} eager={eager} className="aspect-[4/3] w-full rounded-card" />
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Item photos">
          {photos.map((url, index) => {
            const active = index === selected;
            return (
              <button
                key={url}
                type="button"
                onClick={() => setSelected(index)}
                aria-label={`Photo ${index + 1} of ${photos.length}`}
                aria-pressed={active}
                className={cn(
                  "relative size-16 shrink-0 overflow-hidden rounded-card border-2 bg-paper transition-colors",
                  active ? "border-ink" : "border-rule hover:border-ink-soft",
                )}
              >
                <ItemImage item={{ id: item.id, title: `${item.title} photo ${index + 1}`, photoUrl: url }} className="size-full" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

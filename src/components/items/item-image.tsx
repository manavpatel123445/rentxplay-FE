"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { isDemoSlug, itemPhoto } from "@/lib/item-photo";
import type { Item } from "@/lib/types";

/**
 * The item's cover photo from the API, or the demo illustration in /public/items (see itemPhoto).
 * Falls back to the bundled SVG if a seeded demo item's SVG path fails against an external CDN.
 */
export function ItemImage({
  item,
  className,
  eager,
}: {
  item: Pick<Item, "id" | "title"> & { photoUrl?: string | null };
  className?: string;
  eager?: boolean;
}) {
  const initialSrc = itemPhoto(item);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = failedSrc === initialSrc && isDemoSlug(item.id) ? `/items/${item.id}.svg` : initialSrc;

  return (
    <div className={cn("relative overflow-hidden bg-paper", className)}>
      <Image
        src={src}
        alt={item.title}
        fill
        unoptimized
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="object-cover"
        onError={() => {
          if (isDemoSlug(item.id) && src !== `/items/${item.id}.svg`) {
            setFailedSrc(initialSrc);
          }
        }}
      />
    </div>
  );
}

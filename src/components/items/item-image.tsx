import Image from "next/image";
import { cn } from "@/lib/cn";
import { itemPhoto } from "@/lib/item-photo";
import type { Item } from "@/lib/types";

/**
 * The item's cover photo from the API, or the demo illustration in /public/items (see itemPhoto).
 * Pass `eager` for images visible when the page loads (Next.js 16 replaced `priority`).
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
  return (
    <div className={cn("relative overflow-hidden bg-paper", className)}>
      <Image
        src={itemPhoto(item)}
        alt={item.title}
        fill
        unoptimized
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="object-cover"
      />
    </div>
  );
}

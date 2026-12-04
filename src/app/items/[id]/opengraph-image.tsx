import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getItem } from "@/lib/data/items";
import { formatINR } from "@/lib/format";
import { TOKEN_HEX } from "@/lib/tokens";

/**
 * The share card for a listing (WhatsApp, X, Slack…): the item's picture beside a yellow rental tag
 * with its title, price and area. Rendered on the server by next/og and cached with the page.
 */
export const alt = "A gadget for rent on GearLoop";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** next/og draws without our stylesheet, so the colours come from the hex copy of the tokens. */
const TOKENS = TOKEN_HEX;

/**
 * next/og downloads the picture on this server, so only photos from MEDIA_ORIGIN (the media CDN)
 * are fetched: any other address could point the server at an internal host. Unset: no photo.
 */
function shareablePhoto(url: string | null): string | null {
  const origin = process.env.MEDIA_ORIGIN?.trim();
  if (!url || !origin) return null;
  try {
    return new URL(url).origin === new URL(origin).origin ? url : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getItem(id);

  if (!item) {
    return new ImageResponse(
      (
        <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: TOKENS.paper, color: TOKENS.ink, fontSize: 64, fontWeight: 700 }}>
          GearLoop
        </div>
      ),
      size,
    );
  }

  // The demo illustration when there is one (only a known item's slug reaches the file system),
  // else the API's cover photo when it is on the media CDN, else no picture.
  const picture = await readFile(join(process.cwd(), "public", "items", `${item.id}.svg`)).then(
    (svg) => `data:image/svg+xml;base64,${svg.toString("base64")}`,
    () => shareablePhoto(item.photoUrl),
  );

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: TOKENS.paper, padding: 56, gap: 48, color: TOKENS.ink }}>
        <div style={{ display: "flex", width: 560, height: 518, background: TOKENS.card, border: `2px solid ${TOKENS.rule}`, borderRadius: 4, alignItems: "center", justifyContent: "center" }}>
          {/* next/og draws a plain <img>, not next/image. */}
          {picture && <img src={picture} alt="" width={520} height={390} style={{ objectFit: "contain" }} />}
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>GearLoop</div>

          <div style={{ display: "flex", flexDirection: "column", background: TOKENS.tag, padding: "48px 40px 36px", position: "relative" }}>
            {/* The tag's punched hole. */}
            <div style={{ position: "absolute", top: 16, left: 268, width: 20, height: 20, borderRadius: 999, background: TOKENS.paper }} />
            <div style={{ display: "flex", fontSize: 24, color: TOKENS.inkSoft }}>{`For rent in ${item.area}, Ahmedabad`}</div>
            <div style={{ display: "flex", fontSize: 48, fontWeight: 700, lineHeight: 1.05, marginTop: 10 }}>{item.title}</div>
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 26, borderTop: `3px dashed ${TOKENS.ink}`, paddingTop: 20 }}>
              <span style={{ fontSize: 64, fontWeight: 700 }}>{formatINR(item.prices.oneDay)}</span>
              <span style={{ fontSize: 28, marginLeft: 12 }}>a day</span>
            </div>
            <div style={{ display: "flex", fontSize: 24, marginTop: 6 }}>
              {`${formatINR(item.prices.sevenPlus)} a day for 7+ days`}
            </div>
          </div>

          <div style={{ display: "flex", fontSize: 26, color: TOKENS.inkSoft }}>
            {item.rating === null ? "New on GearLoop" : `Rated ${item.rating.toFixed(1)} from ${item.reviewCount} reviews`}
          </div>
        </div>
      </div>
    ),
    size,
  );
}

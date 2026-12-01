import { ImageResponse } from "next/og";
import { TOKEN_HEX } from "@/lib/tokens";

/**
 * Default share card for every page without its own (home, search, lend…). Item pages override it
 * with items/[id]/opengraph-image.tsx.
 */
export const alt = "GearLoop: rent gadgets from people near you in Ahmedabad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** next/og can't read CSS variables, so the colours come from the hex copy of the tokens. */
const TOKENS = TOKEN_HEX;

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: TOKENS.paper, padding: 80, alignItems: "center", gap: 64, color: TOKENS.ink }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 700 }}>GearLoop</div>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.02, marginTop: 24 }}>
            Rent gadgets from people near you
          </div>
          <div style={{ display: "flex", fontSize: 32, color: TOKENS.inkSoft, marginTop: 28 }}>
            Cameras, consoles, drones and more in Ahmedabad
          </div>
        </div>
        {/* The rental tag: the brand's one loud element. */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 300, height: 400, background: TOKENS.tag, paddingTop: 28 }}>
          <div style={{ display: "flex", width: 28, height: 28, borderRadius: 999, background: TOKENS.paper }} />
          <div style={{ display: "flex", fontSize: 30, marginTop: 72 }}>Pay by the day</div>
          <div style={{ display: "flex", width: 220, borderTop: `3px dashed ${TOKENS.ink}`, marginTop: 28 }} />
          <div style={{ display: "flex", fontSize: 30, marginTop: 28, textAlign: "center", padding: "0 24px" }}>
            Deposit back on return
          </div>
        </div>
      </div>
    ),
    size,
  );
}

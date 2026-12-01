/**
 * The colour tokens as hex, for places that can't read the CSS variables in src/app/globals.css:
 * share cards drawn by next/og (opengraph-image.tsx). Everything else uses the Tailwind tokens.
 * Change a colour in globals.css and here together.
 */
export const TOKEN_HEX = {
  paper: "#F6F1E7",
  card: "#FFFDF8",
  rule: "#D9CFBD",
  ink: "#1C1A17",
  inkSoft: "#6B6358",
  tag: "#F5B700",
} as const;

/**
 * How owners photograph their gear, so every listing looks like it came from the same counter and
 * renters can trust the photo shows this exact item. Shown on /lend and, later, in S13 (create
 * listing, photo step). Written up for the team in docs/owner-photo-guide.md: change both together.
 */

/** PRD FR-06: a listing has 3 to 8 photos. */
export const PHOTO_COUNT = { min: 3, max: 8 } as const;

export const PHOTO_RULES = [
  {
    title: "Shoot from overhead",
    text: "Hold your phone flat, about an arm's length above the item. Fit the whole item and everything that comes in the box.",
  },
  {
    title: "Lay it on manila paper",
    text: "A sheet of manila or plain brown paper from any stationery shop. It hides the room behind and makes your gear stand out.",
  },
  {
    title: "Use daylight",
    text: "Near a window, in the day. Turn the flash off: its glare hides the marks and scratches renters want to see.",
  },
  {
    title: "Put the tag in the frame",
    text: "When you list, GearLoop gives the item a code like GL-0421. Write it on a slip of paper and keep it in every photo, so renters know the photo is of this item.",
  },
] as const;

export const PHOTO_SHOTS = [
  "The whole kit, laid out",
  "Close-ups of any wear or damage",
  "The item switched on, if it has a screen or lights",
] as const;

export const PHOTO_AVOID = [
  "Photos from the internet or the maker's website",
  "Filters, or crops that hide damage",
  "Other people, or anything with your address on it",
] as const;

const DEMO_SLUGS = new Set([
  "dji-mini-3",
  "epson-projector-screen",
  "gopro-hero-12",
  "iphone-15-pro",
  "jbl-partybox-310",
  "macbook-air-m3",
  "ps5-2-controllers",
  "sony-a7-iii-kit",
]);

/** If `url` points at one of the bundled demo SVG illustrations, serve it from /items/<slug>.svg. */
export function localDemoIllustration(url: string): string | null {
  const match = url.match(/(?:^|\/)(?:demo\/)?items\/([a-z0-9-]+)\.svg(?:[?#].*)?$/i);
  const slug = match?.[1];
  return slug && DEMO_SLUGS.has(slug) ? `/items/${slug}.svg` : null;
}

export function isDemoSlug(slug: string): boolean {
  return DEMO_SLUGS.has(slug);
}

/**
 * The picture to show for an item: its cover photo from the API, else the demo illustration in
 * /public/items named after its slug. Server and client components both use it.
 */
export function itemPhoto(item: { id: string; photoUrl?: string | null }) {
  if (item.photoUrl) {
    return localDemoIllustration(item.photoUrl) ?? item.photoUrl;
  }
  return `/items/${item.id}.svg`;
}

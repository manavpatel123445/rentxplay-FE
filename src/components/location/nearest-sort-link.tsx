"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useSavedArea } from "./saved-area";

/**
 * The "Nearest" sort on search. The page itself can't see the area this device chose (it lives in
 * the browser), so the link adds it as ?near=, and the results are ordered by distance from there.
 */
export function NearestSortLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const saved = useSavedArea();
  let target = href;
  if (saved) {
    const url = new URL(href, "http://gearloop.invalid");
    url.searchParams.set("near", saved.name);
    target = url.pathname + url.search;
  }
  return <Link href={target} {...props} />;
}

import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** Any address that doesn't exist. Items have their own message in items/[id]/not-found.tsx. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="type-condensed text-5xl font-extrabold">We can&apos;t find that page</h1>
      <p className="mt-3 text-ink-soft">The link may be mistyped or out of date.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/search">Browse items</ButtonLink>
        <ButtonLink href="/" variant="quiet">
          Go to the home page
        </ButtonLink>
      </div>
    </div>
  );
}

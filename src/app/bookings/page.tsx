import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { getSessionState } from "@/lib/auth/session";

export const metadata: Metadata = { title: "My bookings", robots: { index: false, follow: true } };

export default function BookingsPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-10 md:py-16">
      <h1 className="type-condensed text-5xl font-extrabold">My bookings</h1>
      <Suspense fallback={<div aria-label="Loading your bookings" className="mt-8 h-48 animate-pulse rounded-card bg-plate" />}>
        <BookingsContent />
      </Suspense>
    </div>
  );
}

/** S12 bookings list. Logged out: log in first (the login page says why), then come back here. */
async function BookingsContent() {
  const session = await getSessionState();
  if (session.status === "unknown") {
    return (
      <p role="alert" className="mt-8 rounded-card bg-booked-wash px-4 py-3 text-sm font-medium text-booked-ink">
        We couldn&apos;t load your bookings just now. Wait a moment, then reload the page.
      </p>
    );
  }
  if (session.status === "out") redirect("/login?next=/bookings");

  // TODO(API): GET /bookings. Requests can't be sent yet, so every account starts empty.
  return (
    <div className="mt-8 rounded-card border border-dashed border-rule p-8 text-center">
      <p className="font-semibold">No bookings yet</p>
      <p className="mt-1 text-sm text-ink-soft">
        When you request an item, it shows here with its dates and whether the owner has said yes.
      </p>
      <ButtonLink href="/search" className="mt-5">
        Find something to rent
      </ButtonLink>
    </div>
  );
}

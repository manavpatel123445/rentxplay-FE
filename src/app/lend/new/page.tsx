import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ListingForm } from "@/components/lend/listing-form";
import { ButtonLink } from "@/components/ui/button";
import { requireSession } from "@/lib/auth/session";
import { listCategoryGroups } from "@/lib/data/categories";
import { listItems } from "@/lib/data/items";
import { rateGuides } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "List an item",
  robots: { index: false, follow: true },
};

export default function NewListingPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/lend" className="hover:text-ink">
          Lend your gear
        </Link>
        {" / "}
        <span aria-current="page">New listing</span>
      </nav>
      <h1 className="type-condensed mt-3 text-5xl font-extrabold">List an item</h1>
      <p className="mt-2 text-ink-soft">
        Add 3 to 8 clear photos, set your rates and deposit, and choose pickup or delivery in Ahmedabad.
      </p>

      <div className="mt-8">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse rounded-card bg-plate" />}>
          <NewListingContent />
        </Suspense>
      </div>
    </div>
  );
}

async function NewListingContent() {
  const [user, groups, items] = await Promise.all([requireSession("/lend/new"), listCategoryGroups(), listItems()]);
  if (!user.emailVerified) {
    return (
      <div className="rounded-card border border-tag bg-tag-wash p-6">
        <p className="font-bold">Verify your email first</p>
        <p className="mt-1 text-sm">
          We check email verification before owners can publish listings. Open the link we sent to{" "}
          <strong className="font-semibold">{user.email}</strong> or request a new one from your account page.
        </p>
        <ButtonLink href="/account" className="mt-4">
          Go to your account
        </ButtonLink>
      </div>
    );
  }
  return <ListingForm groups={groups} rateGuides={rateGuides(items)} />;
}

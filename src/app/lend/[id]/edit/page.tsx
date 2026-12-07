import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ItemBlocksPanel } from "@/components/lend/item-blocks-panel";
import { ListingForm } from "@/components/lend/listing-form";
import { requireSession } from "@/lib/auth/session";
import { listCategoryGroups } from "@/lib/data/categories";
import { listItems } from "@/lib/data/items";
import { rateGuides } from "@/lib/pricing";
import { getMyItem, listItemBlocks } from "@/lib/lend/items";

export const metadata: Metadata = {
  title: "Edit listing",
  robots: { index: false, follow: true },
};

export function generateStaticParams() {
  return [{ id: "listing" }];
}

export default function EditListingPage(props: PageProps<"/lend/[id]/edit">) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/lend" className="hover:text-ink">
          Lend your gear
        </Link>
        {" / "}
        <span aria-current="page">Edit listing</span>
      </nav>
      <h1 className="type-condensed mt-3 text-5xl font-extrabold">Edit listing</h1>

      <div className="mt-8 space-y-10">
        <Suspense fallback={<div aria-busy="true" className="h-96 animate-pulse rounded-card bg-plate" />}>
          <EditListingContent params={props.params} />
        </Suspense>
      </div>
    </div>
  );
}

async function EditListingContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireSession(`/lend/${id}/edit`);
  const [{ item, error }, groups, live] = await Promise.all([getMyItem(id), listCategoryGroups(), listItems()]);
  if (error) {
    return (
      <p role="alert" className="rounded-card bg-booked-wash px-4 py-3 text-sm font-medium text-booked-ink">
        {error} Wait a moment, then reload the page.
      </p>
    );
  }
  if (!item) notFound();
  const { blocks, error: blocksError } = await listItemBlocks(item.id);

  return (
    <>
      {/* Compared with other owners' listings, not this one. */}
      <ListingForm groups={groups} initial={item} rateGuides={rateGuides(live.filter((other) => other.id !== item.slug))} />
      <ItemBlocksPanel itemId={item.id} slug={item.slug} blocks={blocks} loadError={blocksError} />
    </>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FormError } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { deleteListingAction, toggleListingPauseAction, type ListingMutationState } from "@/lib/lend/actions";
import { STATUS_LABELS, type OwnerItem } from "@/lib/lend/types";

function StatusPill({ status }: { status: OwnerItem["status"] }) {
  const toneClass =
    status === "live"
      ? "bg-ok-wash text-ok-ink border-ok/30"
      : status === "rejected"
        ? "bg-booked-wash text-booked-ink border-booked/30"
        : status === "pending_review"
          ? "bg-tag-wash text-ink border-tag"
          : "bg-plate text-ink-soft border-rule";
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", toneClass)}>
      {STATUS_LABELS[status]}
    </span>
  );
}

function OwnerListingCard({ item }: { item: OwnerItem }) {
  const [pauseState, pauseAction, pausePending] = useActionState<ListingMutationState, FormData>(toggleListingPauseAction, {});
  const [deleteState, deleteAction, deletePending] = useActionState<ListingMutationState, FormData>(deleteListingAction, {});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const error = pauseState.error ?? deleteState.error;
  const cover = item.coverPhotoUrl ?? item.photos[0]?.url;

  return (
    <article className="rounded-card border border-rule bg-card p-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-card bg-plate sm:w-40">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={item.title} className="size-full object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-xs text-ink-soft">No photo</div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={item.status} />
            <Badge>{item.category.name}</Badge>
            <span className="text-xs text-ink-soft">{item.area}</span>
          </div>

          <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
          <p className="mt-1 text-sm">
            <span className="type-price text-lg">{formatINR(item.pricesPaise.oneDay / 100)}</span>
            <span className="text-ink-soft">
              {" "}
              a day · {formatINR(item.depositPaise / 100)} deposit · {item.photos.length} photos
            </span>
          </p>

          {item.status === "rejected" && item.rejectionReason && (
            <p className="mt-2 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
              <strong>Review note:</strong> {item.rejectionReason}
            </p>
          )}

          {error && (
            <div className="mt-2">
              <FormError message={error} />
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ButtonLink href={`/lend/${item.id}/edit`} variant="secondary" size="sm">
              Edit &amp; dates
            </ButtonLink>

            {(item.status === "live" || item.status === "paused") && (
              <form action={pauseAction}>
                <input type="hidden" name="itemId" value={item.id} />
                <input type="hidden" name="slug" value={item.slug} />
                <input type="hidden" name="action" value={item.status === "live" ? "pause" : "resume"} />
                <Button type="submit" variant="quiet" size="sm" loading={pausePending}>
                  {item.status === "live" ? "Pause" : "Resume"}
                </Button>
              </form>
            )}

            {item.status === "live" && (
              <Link href={`/items/${item.slug}`} className="px-2 text-sm font-semibold text-action hover:underline">
                View listing
              </Link>
            )}

            {!confirmDelete ? (
              <Button type="button" variant="plain" size="sm" onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            ) : (
              <form action={deleteAction} className="inline-flex items-center gap-2">
                <input type="hidden" name="itemId" value={item.id} />
                <input type="hidden" name="slug" value={item.slug} />
                <Button type="submit" variant="secondary" size="sm" loading={deletePending}>
                  {deletePending ? "Deleting…" : "Confirm delete"}
                </Button>
                <Button type="button" variant="plain" size="sm" onClick={() => setConfirmDelete(false)}>
                  Keep
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function OwnerListings({ items, loadError }: { items: OwnerItem[]; loadError?: string }) {
  if (loadError) return <FormError message={loadError} />;
  if (items.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-rule bg-card p-8 text-center">
        <p className="font-semibold">You haven&apos;t listed any items yet</p>
        <p className="mt-1 text-sm text-ink-soft">
          Add photos, daily rates, and pickup details to send your first item for review.
        </p>
        <ButtonLink href="/lend/new" className="mt-4">
          List your first item
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <OwnerListingCard key={item.id} item={item} />
      ))}
    </div>
  );
}

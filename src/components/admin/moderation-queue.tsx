"use client";

import { useActionState, useId, useState } from "react";
import { FormError } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fieldBox } from "@/components/ui/field";
import type { AdminActionState } from "@/lib/admin/actions";
import { approveItemAction, rejectItemAction, toggleUserBlockAction } from "@/lib/admin/actions";
import type { AdminItem } from "@/lib/admin/items";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";
import { CONDITION_LABELS, STATUS_LABELS } from "@/lib/lend/types";

function AdminItemCard({ item }: { item: AdminItem }) {
  const id = useId();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveState, approveAction, approving] = useActionState<AdminActionState, FormData>(approveItemAction, {});
  const [rejectState, rejectAction, rejecting] = useActionState<AdminActionState, FormData>(rejectItemAction, {});
  const [blockState, blockAction, blocking] = useActionState<AdminActionState, FormData>(toggleUserBlockAction, {});

  const error = approveState.error ?? rejectState.error ?? blockState.error;
  const ok = approveState.ok ?? rejectState.ok ?? blockState.ok;
  const specEntries = Object.entries(item.specs);

  return (
    <article className="rounded-card border border-rule bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={item.status === "live" ? "verified" : "plain"}>{STATUS_LABELS[item.status]}</Badge>
          <Badge>{item.category.name}</Badge>
          <Badge>{CONDITION_LABELS[item.condition]}</Badge>
          {item.reportCount > 0 && (
            <span className="rounded-full bg-booked-wash px-2.5 py-0.5 text-xs font-semibold text-booked-ink">
              {item.reportCount} {item.reportCount === 1 ? "report" : "reports"}
            </span>
          )}
        </div>
        <span className="font-mono text-xs text-ink-soft">{item.slug}</span>
      </div>

      <h2 className="mt-3 text-xl font-bold">{item.title}</h2>
      <p className="mt-1 text-sm text-ink-soft">{item.description}</p>

      {item.photos.length > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {item.photos.map((photo, index) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photo.s3Key}
              src={photo.url}
              alt={`${item.title} photo ${index + 1}`}
              className="size-24 shrink-0 rounded-card border border-rule bg-plate object-cover"
            />
          ))}
        </div>
      )}

      <dl className="mt-4 grid gap-3 border-y border-dashed border-rule py-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Rates &amp; deposit</dt>
          <dd className="text-ink-soft">
            {formatINR(item.pricesPaise.oneDay / 100)}/day · {formatINR(item.pricesPaise.threePlus / 100)} (3+d) ·{" "}
            {formatINR(item.pricesPaise.sevenPlus / 100)} (7+d) · {formatINR(item.depositPaise / 100)} deposit
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Area &amp; delivery</dt>
          <dd className="text-ink-soft">
            {item.area} ·{" "}
            {item.deliveryFeePaise !== null
              ? `Delivery ${formatINR(item.deliveryFeePaise / 100)} (${item.deliveryRadiusKm ?? 0} km)`
              : "Pickup only"}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Owner</dt>
          <dd className="text-ink-soft">
            {item.owner.name || "Unnamed"} ({item.owner.email}) · {item.owner.strikes} strikes
            {item.owner.blocked ? " · Blocked" : ""}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">In the box &amp; pickup</dt>
          <dd className="text-ink-soft">
            {item.inTheBox.length > 0 ? item.inTheBox.join(", ") : "Not listed"}
            {item.pickupInstructions ? ` — ${item.pickupInstructions}` : ""}
          </dd>
        </div>
        {specEntries.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="font-semibold">Specifications</dt>
            <dd className="text-ink-soft">
              {specEntries.map(([k, v]) => `${k}: ${String(v)}`).join(", ")}
            </dd>
          </div>
        )}
      </dl>

      {item.rejectionReason && (
        <p className="mt-3 rounded-card bg-booked-wash px-3 py-2 text-sm text-booked-ink">
          <strong>Rejection reason:</strong> {item.rejectionReason}
        </p>
      )}

      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
      {ok && (
        <p role="status" className="mt-3 rounded-card bg-ok-wash px-3 py-2 text-sm font-medium text-ok-ink">
          {ok}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(item.status === "pending_review" || item.status === "rejected") && (
          <form action={approveAction}>
            <input type="hidden" name="itemId" value={item.id} />
            <input type="hidden" name="slug" value={item.slug} />
            <Button type="submit" size="sm" loading={approving}>
              {approving ? "Approving…" : "Approve"}
            </Button>
          </form>
        )}

        {(item.status === "pending_review" || item.status === "live" || item.status === "paused") && (
          <Button type="button" variant="secondary" size="sm" onClick={() => setRejectOpen((o) => !o)}>
            {rejectOpen ? "Cancel reject" : "Reject"}
          </Button>
        )}

        <form action={blockAction}>
          <input type="hidden" name="userId" value={item.owner.id} />
          <input type="hidden" name="slug" value={item.slug} />
          <input type="hidden" name="action" value={item.owner.blocked ? "unblock" : "block"} />
          <Button type="submit" variant="plain" size="sm" loading={blocking}>
            {item.owner.blocked ? "Unblock owner" : "Block owner"}
          </Button>
        </form>
      </div>

      {rejectOpen && (
        <form action={rejectAction} className="mt-4 space-y-3 rounded-card border border-rule bg-paper p-4">
          <input type="hidden" name="itemId" value={item.id} />
          <input type="hidden" name="slug" value={item.slug} />
          <label htmlFor={`${id}-reason`} className="block text-sm font-semibold">
            Reason shown to owner
          </label>
          <textarea
            id={`${id}-reason`}
            name="reason"
            rows={2}
            required
            maxLength={500}
            placeholder="e.g. Please retake photos in daylight with the item code visible."
            className={cn(fieldBox(), "block w-full px-3 py-2 text-sm focus-visible:outline-none!")}
          />
          <Button type="submit" size="sm" loading={rejecting}>
            {rejecting ? "Sending rejection…" : "Confirm reject"}
          </Button>
        </form>
      )}
    </article>
  );
}

export function ModerationQueue({ items, loadError }: { items: AdminItem[]; loadError?: string }) {
  if (loadError) return <FormError message={loadError} />;
  if (items.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-rule bg-card p-8 text-center">
        <p className="font-semibold">No listings in this queue</p>
        <p className="mt-1 text-sm text-ink-soft">Switch status tabs above to check other listings.</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {items.map((item) => (
        <AdminItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

"use client";

import { useActionState, useId } from "react";
import { FormError } from "@/components/auth/text-field";
import { Button } from "@/components/ui/button";
import { fieldBox } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import { createBlockAction, deleteBlockAction, type BlockActionState } from "@/lib/lend/actions";
import type { ItemBlock } from "@/lib/lend/types";

function BlockRow({ itemId, slug, block }: { itemId: string; slug: string; block: ItemBlock }) {
  const [state, action, pending] = useActionState<BlockActionState, FormData>(deleteBlockAction, {});
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-semibold">
            {formatShortDate(block.from)} to {formatShortDate(block.to)}
          </p>
          {block.reason && <p className="text-xs text-ink-soft">{block.reason}</p>}
        </div>
        <form action={action}>
          <input type="hidden" name="itemId" value={itemId} />
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="blockId" value={block.id} />
          <Button type="submit" variant="plain" size="sm" loading={pending}>
            {pending ? "Removing…" : "Unblock"}
          </Button>
        </form>
      </div>
      {state.error && <FormError message={state.error} />}
    </li>
  );
}

export function ItemBlocksPanel({
  itemId,
  slug,
  blocks,
  loadError,
}: {
  itemId: string;
  slug: string;
  blocks: ItemBlock[];
  loadError?: string;
}) {
  const id = useId();
  const [state, action, pending] = useActionState<BlockActionState, FormData>(createBlockAction, {});

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-card border border-rule bg-card p-5">
      <h2 id={`${id}-title`} className="type-semi text-2xl font-extrabold">
        Blocked dates
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Block dates when you&apos;re using the item yourself or away. Booked dates can&apos;t be blocked.
      </p>

      {loadError ? (
        <div className="mt-4">
          <FormError message={loadError} />
        </div>
      ) : blocks.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">No blocked dates yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-dashed divide-rule border-y border-rule py-1">
          {blocks.map((block) => (
            <BlockRow key={block.id} itemId={itemId} slug={slug} block={block} />
          ))}
        </ul>
      )}

      <form action={action} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
        <input type="hidden" name="itemId" value={itemId} />
        <input type="hidden" name="slug" value={slug} />
        <div>
          <label htmlFor={`${id}-from`} className="text-xs font-semibold">
            From
          </label>
          <input
            id={`${id}-from`}
            name="from"
            type="date"
            required
            className={cn(fieldBox(), "mt-1 h-11 w-full px-3 text-sm focus-visible:outline-none!")}
          />
        </div>
        <div>
          <label htmlFor={`${id}-to`} className="text-xs font-semibold">
            To
          </label>
          <input
            id={`${id}-to`}
            name="to"
            type="date"
            required
            className={cn(fieldBox(), "mt-1 h-11 w-full px-3 text-sm focus-visible:outline-none!")}
          />
        </div>
        <div>
          <label htmlFor={`${id}-reason`} className="text-xs font-semibold">
            Note <span className="font-normal text-ink-soft">(optional)</span>
          </label>
          <input
            id={`${id}-reason`}
            name="reason"
            type="text"
            maxLength={200}
            placeholder="Personal trip"
            className={cn(fieldBox(), "mt-1 h-11 w-full px-3 text-sm focus-visible:outline-none!")}
          />
        </div>
        <Button type="submit" loading={pending}>
          {pending ? "Blocking…" : "Block dates"}
        </Button>
      </form>
      {state.error && (
        <div className="mt-3">
          <FormError message={state.error} />
        </div>
      )}
    </section>
  );
}

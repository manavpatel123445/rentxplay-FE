"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { fieldBox } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { duration } from "@/lib/motion";

type Props = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Shown inside the field before the text, e.g. "+91". */
  leading?: ReactNode;
  /** Shown inside the field after the text, e.g. a show-password button. */
  trailing?: ReactNode;
};

/**
 * Outlined text field (56px tall, Material size) with its label above and its error or hint below,
 * tied together for screen readers.
 */
export function TextField({ id, label, error, hint, leading, trailing, className, ...input }: Props) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div
        className={cn(fieldBox(Boolean(error)), "mt-1.5 flex h-14 items-center")}
      >
        {leading && <span className="pl-4 text-ink-soft">{leading}</span>}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          // The wrapper draws the focus ring; `!` beats the global :focus-visible outline.
          className="h-full min-w-0 flex-1 rounded-input bg-transparent px-4 text-base text-ink outline-none placeholder:text-ink-soft focus-visible:outline-none!"
          {...input}
        />
        {trailing}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key={error}
            id={errorId}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration.fast }}
            className="mt-1.5 text-sm font-medium text-booked-ink"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      {hint && (
        <div id={hintId} className="mt-1.5 text-sm text-ink-soft">
          {hint}
        </div>
      )}
    </div>
  );
}

/** An error about the whole form (offline, or the request failed), shown above the submit button. */
export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-card bg-booked-wash px-4 py-3 text-sm font-medium text-booked-ink">
      {message}
    </p>
  );
}

/** A password field with a show/hide button. */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <Button type="button" variant="quiet" size="sm" onClick={onToggle} aria-pressed={shown} className="mr-2 shrink-0">
      {shown ? "Hide" : "Show"}
    </Button>
  );
}

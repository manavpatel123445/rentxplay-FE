"use client";

import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

/** After this long, say it is still going (the API may be busy; the server retries by itself). */
const SLOW_MS = 3000;

/** Full-width primary button that says what is happening while the form sends, and when it's slow. */
export function SubmitButton({
  pending,
  pendingLabel,
  slowLabel,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  slowLabel?: string;
  children: ReactNode;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending || !slowLabel) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending, slowLabel]);

  return (
    <motion.button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      whileTap={pending ? undefined : { scale: 0.97 }}
      className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-action px-7 text-base font-semibold text-card transition-colors hover:bg-action-dark disabled:cursor-wait disabled:bg-action/70"
    >
      {pending && (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" />
      )}
      {pending ? (slow && slowLabel) || pendingLabel : children}
    </motion.button>
  );
}

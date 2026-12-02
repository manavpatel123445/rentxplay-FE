"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** After this long, say it is still going (the API may be busy; the server retries by itself). */
const SLOW_MS = 3000;

/** Full-width large primary button that says what is happening while the form sends, and when it's slow. */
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
    <Button type="submit" size="lg" loading={pending} className="w-full">
      {pending ? (slow && slowLabel) || pendingLabel : children}
    </Button>
  );
}

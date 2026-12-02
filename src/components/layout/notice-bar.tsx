"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { dismissNotice } from "@/lib/auth/actions";

/**
 * Shows a one-time notice and forgets it on the server straight away, so it appears once. Keeps the
 * text until the person closes it, even after the cookie is gone and the page re-renders.
 */
export function NoticeBar({ message }: { message: string | null }) {
  const [shown, setShown] = useState(message);
  const [lastMessage, setLastMessage] = useState(message);
  if (message !== lastMessage) {
    setLastMessage(message);
    if (message) setShown(message);
  }

  useEffect(() => {
    if (message) void dismissNotice();
  }, [message]);

  if (!shown) return null;
  return (
    <div role="status" className="border-b border-rule bg-ok-wash">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 text-sm">
        <p className="font-medium text-ok-ink">{shown}</p>
        <Button type="button" variant="plain" size="sm" onClick={() => setShown(null)} className="shrink-0">
          Close notice
        </Button>
      </div>
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { dismissNotice } from "@/lib/auth/actions";

/**
 * Shows a one-time notice and forgets it on the server straight away, so it appears once. Keeps the
 * text while the person stays on the page it appeared on (even after the cookie is gone and the page
 * re-renders), and drops it when they close it or move to another page: "Password changed" belongs
 * to /login, not to the home page they land on after logging in.
 */
export function NoticeBar({ message }: { message: string | null }) {
  const pathname = usePathname();
  const [shown, setShown] = useState(message ? { text: message, path: pathname } : null);
  const [lastMessage, setLastMessage] = useState(message);
  if (message !== lastMessage) {
    setLastMessage(message);
    if (message) setShown({ text: message, path: pathname });
  }

  useEffect(() => {
    if (message) void dismissNotice();
  }, [message]);

  if (!shown || shown.path !== pathname) return null;
  return (
    <div role="status" className="border-b border-rule bg-ok-wash">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 text-sm">
        <p className="font-medium text-ok-ink">{shown.text}</p>
        <Button type="button" variant="plain" size="sm" onClick={() => setShown(null)} className="shrink-0">
          Close notice
        </Button>
      </div>
    </div>
  );
}

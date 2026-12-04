"use client";

import { useActionState } from "react";
import { FormError } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { logOutAllAction, revokeSessionAction, type SessionActionState } from "@/lib/auth/session-actions";
import type { DeviceSession } from "@/lib/auth/sessions";

function describeAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/") && !ua.includes("Chromium")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/") && !ua.includes("Chrome/")) browser = "Safari";

  let os = "";
  if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Linux")) os = "Linux";

  return os ? `${browser} on ${os}` : browser;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function SessionRow({ session }: { session: DeviceSession }) {
  const [state, action, pending] = useActionState<SessionActionState, FormData>(revokeSessionAction, {});
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span>{describeAgent(session.userAgent)}</span>
            {session.current && <Badge tone="verified">This device</Badge>}
          </p>
          <p className="mt-0.5 text-xs text-ink-soft">
            Signed in {formatDate(session.createdAt)}
            {session.ip ? ` from ${session.ip}` : ""}
          </p>
        </div>
        {!session.current && (
          <form action={action}>
            <input type="hidden" name="sessionId" value={session.id} />
            <input type="hidden" name="current" value="0" />
            <Button type="submit" variant="secondary" size="sm" loading={pending}>
              {pending ? "Logging out…" : "Log out"}
            </Button>
          </form>
        )}
      </div>
      {state.error && <FormError message={state.error} />}
    </li>
  );
}

export function ActiveSessions({ sessions, loadError }: { sessions: DeviceSession[]; loadError?: string }) {
  const [allState, allAction, allPending] = useActionState<SessionActionState, FormData>(logOutAllAction, {});

  if (loadError) {
    return <FormError message={loadError} />;
  }

  return (
    <div>
      {sessions.length === 0 ? (
        <p className="text-sm text-ink-soft">No active sessions found.</p>
      ) : (
        <ul className="divide-y divide-dashed divide-rule">
          {sessions.map((session) => (
            <SessionRow key={session.id} session={session} />
          ))}
        </ul>
      )}
      {allState.error && (
        <div className="mt-3">
          <FormError message={allState.error} />
        </div>
      )}
      {sessions.length > 0 && (
        <form action={allAction} className="perforated -mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <p className="text-xs text-ink-soft">Signs out every browser and app using this account.</p>
          <Button type="submit" variant="secondary" size="sm" loading={allPending}>
            {allPending ? "Logging out all…" : "Log out all devices"}
          </Button>
        </form>
      )}
    </div>
  );
}

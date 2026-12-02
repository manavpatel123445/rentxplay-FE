import type { ReactNode } from "react";
import { AuthHeading } from "./auth-heading";

/** An emailed link that can't be used (expired, used, incomplete): what happened, and what to do next. */
export function LinkProblem({ message, note, children }: { message: string; note?: string; children: ReactNode }) {
  return (
    <div role="alert">
      <AuthHeading title="This link no longer works" intro={message} />
      {note && <p className="mt-3 text-sm text-ink-soft">{note}</p>}
      <div className="mt-8 flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export const LINK_EXPIRED = "This link has expired or was already used.";
/** Each new email replaces the last link (the API keeps only the newest). */
export const NEWEST_LINK_NOTE = "Only the newest email's link works. If you asked more than once, use the latest email.";
export const LINK_INCOMPLETE = "This link is incomplete. Open it again from the email.";

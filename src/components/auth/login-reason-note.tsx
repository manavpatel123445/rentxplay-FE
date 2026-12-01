import type { LoginReason } from "@/lib/auth/reason";
import { formatShortDate } from "@/lib/format";

/**
 * Says why this page asked for a log in and what happens after, e.g. "Log in to request PS5 + 2
 * controllers for 2 Dec to 4 Dec. You'll come straight back with your dates kept."
 */
export function LoginReasonNote({ reason, mode }: { reason: LoginReason; mode: "login" | "signup" }) {
  const verb = mode === "login" ? "Log in" : "Create an account";
  return (
    <p role="status" className="mt-6 rounded-card border border-tag bg-tag-wash px-4 py-3 text-sm leading-relaxed">
      {reason.kind === "booking" ? (
        <>
          {verb} to request <strong className="font-semibold">{reason.itemTitle}</strong>
          {reason.dates && (
            <>
              {" "}
              for <span className="font-mono font-semibold">{formatShortDate(reason.dates.from)}</span> to{" "}
              <span className="font-mono font-semibold">{formatShortDate(reason.dates.to)}</span>
            </>
          )}
          .{" "}
          {reason.dates
            ? "You'll come straight back to your booking with your dates kept."
            : "You'll come straight back to the item."}{" "}
          Nothing is charged yet.
        </>
      ) : (
        <>
          {verb} to see {reason.what}. You&apos;ll come straight back afterwards.
        </>
      )}
    </p>
  );
}

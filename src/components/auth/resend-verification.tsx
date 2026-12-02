"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { resendVerificationEmail, type ResendState } from "@/lib/auth/email-link-actions";
import { cn } from "@/lib/cn";

/**
 * "Resend email": a new verification link to the logged-in user (the old link stops working).
 * Says "Sent" or the API's reason it couldn't. If the email turns out to be confirmed already,
 * the page refreshes so the banner goes away.
 */
export function ResendVerification({ label = "Resend email", className }: { label?: string; className?: string }) {
  const [state, action, pending] = useActionState<ResendState, FormData>(resendVerificationEmail, {});
  const router = useRouter();

  useEffect(() => {
    if (state.alreadyVerified) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <Button type="submit" variant="secondary" loading={pending}>
        {pending ? "Sending…" : state.sent ? "Send again" : label}
      </Button>
      <p role="status" aria-live="polite" className="text-sm">
        {state.sent && <span className="font-medium text-ok-ink">Sent. Check your inbox for the new link.</span>}
        {state.error && <span className="font-medium text-booked-ink">{state.error}</span>}
      </p>
    </form>
  );
}

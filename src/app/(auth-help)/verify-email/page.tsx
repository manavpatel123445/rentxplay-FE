import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { LINK_INCOMPLETE } from "@/components/auth/link-problem";
import { VerifyEmail } from "@/components/auth/verify-email";
import { Spinner } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";
import { isLinkToken } from "@/lib/auth/validate";

/** no-referrer: the token in this page's address must never reach another site (or our own logs) in a Referer header. */
export const metadata: Metadata = { title: "Verify your email", robots: { index: false }, referrer: "no-referrer" };

/**
 * The link from the verification email (/verify-email?token=…). Rendering the page never uses the
 * token: the browser POSTs it once after load (see VerifyEmail), so link checkers that only GET
 * the page can't use it up. Works logged in or out (the link may be opened on another device).
 */
export default function VerifyEmailPage(props: PageProps<"/verify-email">) {
  return (
    <Suspense fallback={<Verifying />}>
      <Verify searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Verify({ searchParams }: { searchParams: PageProps<"/verify-email">["searchParams"] }) {
  const [{ token }, user] = await Promise.all([searchParams, getSession()]);
  const valid = isLinkToken(token);
  return (
    <VerifyEmail
      token={valid ? token : null}
      loggedIn={Boolean(user)}
      initial={valid ? undefined : { status: "invalid", message: LINK_INCOMPLETE }}
    />
  );
}

function Verifying() {
  return (
    <div role="status">
      <AuthHeading title="Verifying your email…" intro="This takes a moment." />
      <Spinner className="mt-8 size-6 text-action" />
    </div>
  );
}

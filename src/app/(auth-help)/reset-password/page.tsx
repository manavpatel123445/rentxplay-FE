import type { Metadata } from "next";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/auth/form-skeleton";
import { LINK_INCOMPLETE, LinkProblem, NEWEST_LINK_NOTE } from "@/components/auth/link-problem";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { ButtonLink } from "@/components/ui/button";
import { isLinkToken } from "@/lib/auth/validate";

/** no-referrer: the token in this page's address must never reach another site (or our own logs) in a Referer header. */
export const metadata: Metadata = { title: "Set a new password", robots: { index: false }, referrer: "no-referrer" };

/** S04: the link from the reset email (/reset-password?token=…). Open to everyone. */
export default function ResetPasswordPage(props: PageProps<"/reset-password">) {
  return (
    <Suspense fallback={<FormSkeleton fields={2} />}>
      <Reset searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Reset({ searchParams }: { searchParams: PageProps<"/reset-password">["searchParams"] }) {
  const { token } = await searchParams;
  if (!isLinkToken(token)) {
    return (
      <LinkProblem message={LINK_INCOMPLETE} note={NEWEST_LINK_NOTE}>
        <ButtonLink href="/forgot-password">Get a new link</ButtonLink>
      </LinkProblem>
    );
  }
  return <ResetPasswordForm token={token} />;
}

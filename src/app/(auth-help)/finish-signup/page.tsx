import type { Metadata } from "next";
import { Suspense } from "react";
import { FinishSignupForm } from "@/components/auth/finish-signup-form";
import { FormSkeleton } from "@/components/auth/form-skeleton";
import { LINK_INCOMPLETE, LinkProblem, NEWEST_LINK_NOTE } from "@/components/auth/link-problem";
import { ButtonLink } from "@/components/ui/button";
import { isLinkToken } from "@/lib/auth/validate";

/** no-referrer: the token in this page's address must never reach another site (or our own logs) in a Referer header. */
export const metadata: Metadata = { title: "Finish signing up", robots: { index: false }, referrer: "no-referrer" };

/** S04: the link from the "finish signing up" email (/finish-signup?token=…). Open to everyone. */
export default function FinishSignupPage(props: PageProps<"/finish-signup">) {
  return (
    <Suspense fallback={<FormSkeleton fields={1} />}>
      <Finish searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Finish({ searchParams }: { searchParams: PageProps<"/finish-signup">["searchParams"] }) {
  const { token } = await searchParams;
  if (!isLinkToken(token)) {
    return (
      <LinkProblem message={LINK_INCOMPLETE} note={NEWEST_LINK_NOTE}>
        <ButtonLink href="/signup">Sign up again</ButtonLink>
      </LinkProblem>
    );
  }
  return <FinishSignupForm token={token} />;
}

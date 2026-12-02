import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ConsentNote } from "@/components/auth/consent-note";
import { FormSkeleton } from "@/components/auth/form-skeleton";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginReasonNote } from "@/components/auth/login-reason-note";
import { LoginForm } from "@/components/auth/login-form";
import { LINK_EMAIL_COOKIE } from "@/lib/auth/cookies";
import { getSession } from "@/lib/auth/session";
import { loginReason } from "@/lib/auth/reason";
import { safeNext } from "@/lib/auth/validate";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <>
      <AuthHeading title="Welcome back" intro="Log in to request items, pay and track your rentals." />
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <Gate searchParams={props.searchParams} />
      </Suspense>
      <ConsentNote />
    </>
  );
}

/** Already logged in: go straight on. Otherwise show the form, carrying ?next through. */
async function Gate({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const [user, params, jar] = await Promise.all([getSession(), searchParams, cookies()]);
  const next = safeNext(params.next);
  if (user) redirect(next);
  const reason = loginReason(next);
  return (
    <>
      {reason && <LoginReasonNote reason={reason} mode="login" />}
      <GoogleButton next={next} mode="login" />
      <LoginForm next={next} linkEmail={jar.get(LINK_EMAIL_COOKIE)?.value} />
    </>
  );
}

import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ConsentNote } from "@/components/auth/consent-note";
import { FormSkeleton } from "@/components/auth/form-skeleton";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginReasonNote } from "@/components/auth/login-reason-note";
import { SignupForm } from "@/components/auth/signup-form";
import { GOOGLE_OFF_COOKIE } from "@/lib/auth/cookies";
import { getSession } from "@/lib/auth/session";
import { loginReason } from "@/lib/auth/reason";
import { safeNext } from "@/lib/auth/validate";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function SignupPage(props: PageProps<"/signup">) {
  return (
    <>
      <AuthHeading title="Create your account" intro="Rent from people near you in Ahmedabad, or lend what you own." />
      <Suspense fallback={<FormSkeleton fields={4} />}>
        <Gate searchParams={props.searchParams} />
      </Suspense>
      <ConsentNote />
    </>
  );
}

async function Gate({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const [user, params, jar] = await Promise.all([getSession(), searchParams, cookies()]);
  const next = safeNext(params.next);
  if (user) redirect(next);
  const reason = await loginReason(next);
  return (
    <>
      {reason && <LoginReasonNote reason={reason} mode="signup" />}
      <GoogleButton next={next} mode="signup" off={Boolean(jar.get(GOOGLE_OFF_COOKIE))} />
      <SignupForm next={next} />
    </>
  );
}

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
import { FormError } from "@/components/auth/text-field";
import { GOOGLE_OFF_COOKIE, LINK_EMAIL_COOKIE } from "@/lib/auth/cookies";
import { googleErrorMessage } from "@/lib/auth/google-errors";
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

/**
 * Already logged in: go straight on. Otherwise show the form, carrying ?next through, and say why
 * "Continue with Google" didn't finish when the callback sent ?error=<key> (see google-errors.ts).
 */
async function Gate({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const [user, params, jar] = await Promise.all([getSession(), searchParams, cookies()]);
  const next = safeNext(params.next);
  if (user) redirect(next);
  const reason = await loginReason(next);
  const linkEmail = jar.get(LINK_EMAIL_COOKIE)?.value;
  const googleOff = Boolean(jar.get(GOOGLE_OFF_COOKIE));
  // With the email filled in, the form itself explains LINK_REQUIRES_PASSWORD.
  const googleError = params.error === "google_link" && linkEmail ? null : googleErrorMessage(params.error);
  return (
    <>
      {reason && <LoginReasonNote reason={reason} mode="login" />}
      {googleError && (
        <div className="mt-8">
          <FormError message={googleError} />
        </div>
      )}
      {/* The error already says Google is off; no second line saying so. */}
      {!(googleOff && params.error === "google_unavailable") && <GoogleButton next={next} mode="login" off={googleOff} />}
      <LoginForm next={next} linkEmail={linkEmail} />
    </>
  );
}

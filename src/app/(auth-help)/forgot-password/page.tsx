import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

/** Open to everyone, logged in or not: asks the API to email a reset link. */
export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Forgot your password?" intro="Enter the email you use for GearLoop. We'll send you a link to set a new one." />
      <ForgotPasswordForm />
      <p className="mt-6 text-sm text-ink-soft">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-action underline-offset-2 hover:underline">
          Log in
        </Link>
      </p>
    </>
  );
}

import type { ReactNode } from "react";

/** Forgot password, reset password and verify email: one narrow column, the width of the login form. */
export default function AuthHelpLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[400px] px-5 pt-4 pb-16 md:pt-10 md:pb-24">{children}</div>;
}

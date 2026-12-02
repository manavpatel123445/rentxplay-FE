"use client";

import type { ReactNode } from "react";
import { logOut } from "@/lib/auth/actions";
import { forgetGoogleAutoSelect } from "./google-identity";

/** A form that logs out, and tells Google Sign-In not to pick this account again by itself. */
export function LogOutForm({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <form action={logOut} onSubmit={forgetGoogleAutoSelect} className={className}>
      {children}
    </form>
  );
}

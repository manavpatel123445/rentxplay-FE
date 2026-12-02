import type { ReactNode } from "react";
import { logOut } from "@/lib/auth/actions";

/** A form that logs out (POST, so a link or prefetch can't log anyone out). */
export function LogOutForm({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <form action={logOut} className={className}>
      {children}
    </form>
  );
}

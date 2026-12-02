import Image from "next/image";
import { GOOGLE_CLIENT_ID } from "@/lib/auth/google-flow";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * "Continue with Google": our own button, a plain link to /auth/google/start, which sends the whole
 * page to Google's account chooser and back (OAuth code flow with PKCE; see
 * src/lib/auth/google-flow.ts). No Google script runs on our pages, so it never shows a name or
 * email, and it can't be blocked the way a Google frame can.
 *
 * Google's branding rules: the unmodified multicolour "G" at 18px on the left, the words
 * "Continue with Google", a light fill and a thin border. Same height and width as our other
 * full-width buttons, so it lines up with the email field and the Log in button.
 *
 * `off`: the API said Google sign-in is off (the callback set a cookie), so offer email instead.
 */
export function GoogleButton({ next, mode, off }: { next: string; mode: "login" | "signup" | "connect"; off?: boolean }) {
  // The same setting /auth/google/start uses (a server component, so GOOGLE_CLIENT_ID counts too).
  if (!GOOGLE_CLIENT_ID) return null;
  const spacing = mode === "connect" ? "" : "mt-8";
  if (off) {
    return (
      <p className={cn(spacing, "text-sm text-ink-soft")}>
        {mode === "connect" ? "Google isn't available right now. Try connecting it later." : "Google sign-in isn't available right now. Use your email."}
      </p>
    );
  }

  const params = new URLSearchParams(mode === "connect" ? { mode: "connect" } : next === "/" ? {} : { next });
  const href = `/auth/google/start${params.size ? `?${params}` : ""}`;
  return (
    <div className={spacing}>
      {/* A plain <a>, not <Link>: a Route Handler that redirects to Google must never be prefetched. */}
      <a
        href={href}
        className={cn(buttonStyles({ variant: "outline", size: "lg" }), "w-full gap-3!")}
      >
        <Image src="/brand/google-g.svg" alt="" width={18} height={18} unoptimized className="size-[18px] shrink-0" />
        Continue with Google
      </a>
      {mode !== "connect" && (
        <p className="mt-6 flex items-center gap-3 text-sm text-ink-soft" aria-hidden>
          <span className="h-px flex-1 bg-rule" />
          or use your email
          <span className="h-px flex-1 bg-rule" />
        </p>
      )}
    </div>
  );
}

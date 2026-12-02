import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * primary: the one main action (teal). secondary: an ink outline that fills on hover.
 * quiet: a teal-text action beside a primary one ("Go to the home page"). plain: an ink-text
 * action in chrome (header "Log in", "Cancel", "Close notice"). outline: a light button with a thin
 * border, for third-party sign-in. link: inline text that underlines on hover.
 */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "plain" | "outline" | "link";
/** sm 36px (inside bars and chips), md 40px (default), lg 52px (full-width form buttons, booking). */
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors " +
  // Disabled is greyed out; loading (aria-busy) keeps its colour and shows a spinner instead.
  "disabled:cursor-not-allowed disabled:not-aria-busy:bg-rule disabled:not-aria-busy:text-ink-soft aria-busy:cursor-wait aria-busy:opacity-80";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-action text-card hover:bg-action-dark",
  secondary: "border-2 border-ink text-ink hover:bg-ink hover:text-paper",
  quiet: "text-action hover:bg-action-wash",
  plain: "text-ink hover:bg-plate",
  outline: "border border-ink-soft bg-card text-ink hover:bg-paper",
  link: "text-action underline-offset-4 hover:underline",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-10 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

/** The classes for a button, for elements Button can't render (a plain <a>, a motion.button). */
export function buttonStyles({ variant = "primary", size = "md" }: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return cn(base, variants[variant], variant === "link" ? "h-auto px-0 text-sm" : sizes[size]);
}

/** A small spinner in the text colour, for buttons that are sending. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none",
        className,
      )}
    />
  );
}

type Style = { variant?: ButtonVariant; size?: ButtonSize };

/**
 * `loading`: the action is running. The button stops taking clicks, keeps its colour, shows a
 * spinner and tells screen readers it's busy. Put what is happening in the children ("Logging in…").
 */
export function Button({
  variant,
  size,
  loading = false,
  className,
  disabled,
  children,
  ...props
}: ComponentProps<"button"> & Style & { loading?: boolean }) {
  return (
    <button
      className={cn(buttonStyles({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Style) {
  return <Link className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

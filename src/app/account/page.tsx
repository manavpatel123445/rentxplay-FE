import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ActiveSessions } from "@/components/account/active-sessions";
import { YourArea } from "@/components/account/your-area";
import { GoogleButton } from "@/components/auth/google-button";
import { LogOutForm } from "@/components/auth/log-out-form";
import { ResendVerification } from "@/components/auth/resend-verification";
import { FormError } from "@/components/auth/text-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowIcon } from "@/components/ui/icons";
import { GOOGLE_OFF_COOKIE } from "@/lib/auth/cookies";
import { googleErrorMessage } from "@/lib/auth/google-errors";
import { getSessionState, type SessionUser } from "@/lib/auth/session";
import { listSessions } from "@/lib/auth/sessions";
import { cn } from "@/lib/cn";
import { formatINR } from "@/lib/format";

export const metadata: Metadata = { title: "Account", robots: { index: false, follow: true } };

export default function AccountPage(props: PageProps<"/account">) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-16">
      <Suspense fallback={<AccountSkeleton />}>
        <AccountContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

/**
 * S18 profile, laid out like a rental counter: the renter's card, what's left before a first
 * booking, and a receipt of rentals. Only real account data is shown; bookings and listings
 * aren't in the API yet, so those stay empty. Logged out: log in first, then come back here.
 */
async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [session, params, jar] = await Promise.all([getSessionState(), searchParams, cookies()]);
  if (session.status === "unknown") {
    return (
      <p role="alert" className="rounded-card bg-booked-wash px-4 py-3 text-sm font-medium text-booked-ink">
        We couldn&apos;t load your account just now. Wait a moment, then reload the page.
      </p>
    );
  }
  if (session.status === "out") redirect("/login?next=/account");
  const user = session.user;
  const { sessions, error: sessionsError } = await listSessions();

  return (
    <>
      {!user.emailVerified && <VerifyEmailBanner email={user.email} />}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <div className="space-y-8">
          <RenterCard user={user} />
          <ReadyToBook user={user} />
        </div>

        <div className="space-y-8">
          <Panel title="Your rentals" action={{ href: "/bookings", label: "All bookings" }}>
            {/* TODO(API): GET /bookings/summary. Booking requests can't be sent yet, so these are all zero. */}
            <dl className="divide-y divide-dashed divide-rule">
              <Row label="Requests waiting for an owner" value="0" />
              <Row label="Upcoming rentals" value="0" />
              <Row label="Deposits held" value={formatINR(0)} />
            </dl>
            <p className="perforated -mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 px-5 pt-4 text-sm">
              <span className="text-ink-soft">No rentals yet. Your requests and receipts will show here.</span>
              <ArrowLink href="/search">Find something to rent</ArrowLink>
            </p>
          </Panel>

          <Panel title="Lending" action={{ href: "/lend", label: "Your listings" }}>
            <p className="text-sm text-ink-soft">
              List cameras, consoles, drones or other gadgets you own, upload photos, and manage blocked dates.
            </p>
            <div className="mt-3 flex flex-wrap gap-4">
              <ArrowLink href="/lend/new">List an item</ArrowLink>
              <ArrowLink href="/lend">Photo guide and listings</ArrowLink>
            </div>
          </Panel>

          {user.role === "admin" && (
            <Panel title="Moderation" action={{ href: "/admin", label: "Open queue" }}>
              <p className="text-sm text-ink-soft">
                Review new and updated listings, approve or reject submissions, and manage blocked accounts.
              </p>
            </Panel>
          )}

          <GoogleConnection user={user} error={params.error} off={Boolean(jar.get(GOOGLE_OFF_COOKIE))} />

          <Panel title="Signed-in devices">
            <ActiveSessions sessions={sessions} loadError={sessionsError} />
          </Panel>

          <Panel title="Your area">
            <YourArea />
          </Panel>

          <Panel title="Help">
            <ul className="space-y-2 text-sm">
              <li>
                <ArrowLink href="/#how">How renting works</ArrowLink>
              </li>
              <li>
                <ArrowLink href="/#safety">Deposits, refunds and damage</ArrowLink>
              </li>
            </ul>
          </Panel>

          <LogOutForm className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-6">
            <p className="text-sm text-ink-soft">Logged in on this device as {user.email}.</p>
            <Button type="submit" variant="secondary">
              Log out
            </Button>
          </LogOutForm>
        </div>
      </div>
    </>
  );
}

/** Shown until the email is confirmed. The link in the sign-up email confirms it; this sends a new one. */
function VerifyEmailBanner({ email }: { email: string }) {
  return (
    <section aria-labelledby="verify-email" className="mb-8 rounded-card border border-tag bg-tag-wash p-5">
      <h2 id="verify-email" className="font-bold">
        Please verify your email
      </h2>
      <p className="mt-1 text-sm">
        We sent a link to <strong className="font-semibold break-all">{email}</strong>. Open it to confirm this is your
        address. No email? Check your spam folder, or get a new link.
      </p>
      <ResendVerification className="mt-4" />
    </section>
  );
}

/** The renter's card: a sideways tag with a punched hole, like the ticket a rental counter hands you. */
function RenterCard({ user }: { user: SessionUser }) {
  return (
    <section aria-labelledby="renter-name" className="tag-h tag-outline">
      <div className="tag-h relative bg-card py-6 pr-6 pl-12">
        <span className="tag-hole top-1/2 left-4 -translate-y-1/2" aria-hidden />
        <p className="font-mono text-code font-medium text-ink-soft">Renter&apos;s card</p>
        <div className="mt-3 flex items-center gap-4">
          <span
            aria-hidden
            className="type-condensed grid size-14 shrink-0 place-items-center rounded-full bg-tag text-2xl font-extrabold"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 id="renter-name" className="type-condensed truncate text-4xl leading-none font-extrabold">
              {user.name}
            </h1>
            <p className="mt-1 flex min-w-0 items-center gap-2">
              <span className="truncate text-ink-soft">{user.email}</span>
              {user.emailVerified && (
                <Badge tone="verified" className="shrink-0">
                  Verified
                </Badge>
              )}
            </p>
          </div>
        </div>
        {user.signedInWith && (
          <p className="perforated -mr-6 -ml-12 mt-5 pt-3 pr-6 pl-12 text-xs text-ink-soft">
            {user.signedInWith === "google" ? "Signed in with Google." : "Signed in with your email and password."}
          </p>
        )}
      </div>
    </section>
  );
}

/** What's left before a first booking, as numbered steps with a done or to-do stamp. */
function ReadyToBook({ user }: { user: SessionUser }) {
  const steps: { title: string; detail: string; done: boolean | null }[] = [
    {
      title: "Email",
      detail: user.emailVerified ? `${user.email}, verified.` : `${user.email}, waiting for you to open the link we sent.`,
      done: user.emailVerified,
    },
    {
      title: "Mobile number",
      detail: user.phone
        ? `${formatPhone(user.phone)}${user.phoneVerified ? ", confirmed." : ", waiting for its one-time code."}`
        : "You'll add it and confirm a one-time code before your first booking, so the owner can reach you after you pay.",
      done: user.phoneVerified,
    },
    // Informational: paying happens at checkout, so it never counts towards "done".
    { title: "Payment", detail: "UPI or card through Razorpay at checkout. GearLoop never stores your card.", done: null },
  ];
  const required = steps.filter((s) => s.done !== null);
  const doneCount = required.filter((s) => s.done).length;

  return (
    <section aria-labelledby="ready" className="rounded-card border border-rule bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="ready" className="type-semi text-2xl font-extrabold">
          Ready to book
        </h2>
        <p className="font-mono text-sm text-ink-soft">
          {doneCount} of {required.length} done
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Steps done before your first booking"
        aria-valuemin={0}
        aria-valuemax={required.length}
        aria-valuenow={doneCount}
        className="mt-3 h-2 overflow-hidden rounded-full bg-plate"
      >
        <div className="h-full rounded-full bg-ink" style={{ width: `${(doneCount / required.length) * 100}%` }} />
      </div>

      <ol className="mt-5">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3 border-t border-rule py-4">
            <span aria-hidden className="type-price w-7 shrink-0 pt-0.5 text-sm text-ink-soft">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold">{step.title}</h3>
                <Status done={step.done} />
              </div>
              <p className="mt-1 text-sm break-words text-ink-soft">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Connect Google, so the next sign-in can skip the password. Connected when the API says so, or when
 * this browser signed in with Google. Unsure is fine: connecting the same Google account twice is a no-op.
 * `error`: why the last try didn't finish (?error=<key> from the Google callback).
 */
function GoogleConnection({ user, error, off }: { user: SessionUser; error: unknown; off: boolean }) {
  const connected = user.googleConnected ?? user.signedInWith === "google";
  const message = googleErrorMessage(error, user.email);
  if (connected) {
    return (
      <Panel title="Google">
        <p className="flex items-center gap-2 text-sm">
          <Badge tone="verified">Connected</Badge>
          <span className="text-ink-soft">Google connected. You can sign in with Google.</span>
        </p>
      </Panel>
    );
  }
  return (
    <Panel title="Connect Google">
      <p className="mb-4 text-sm text-ink-soft">
        Sign in with Google next time instead of your password. Use the Google account for {user.email}.
      </p>
      {message && (
        <div className="mb-4">
          <FormError message={message} />
        </div>
      )}
      <GoogleButton next="/account" mode="connect" off={off} />
    </Panel>
  );
}

/** "+919876543210" or "9876543210" -> "+91 98765 43210". */
function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
}

/** Done is inked like a stamp (ok green); to do is a plain outline; null means "happens later". */
function Status({ done }: { done: boolean | null }) {
  const label = done === null ? "At checkout" : done ? "Done" : "To do";
  return (
    <span
      className={cn(
        "shrink-0 rounded-card px-1.5 py-0.5 font-mono text-code leading-none font-semibold whitespace-nowrap",
        done ? "-rotate-3 border-2 border-ok py-1 text-ok-ink" : "border border-rule text-ink-soft",
      )}
    >
      {label}
    </span>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: { href: string; label: string };
  children: ReactNode;
}) {
  const id = `panel-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="rounded-card border border-rule bg-card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="font-bold">
          {title}
        </h2>
        {action && <ArrowLink href={action.href}>{action.label}</ArrowLink>}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="type-price text-lg">{value}</dd>
    </div>
  );
}

function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-1 text-sm font-semibold text-action hover:underline">
      {children}
      <ArrowIcon className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

function AccountSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your account" className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-8">
        <div className="h-44 animate-pulse rounded-card bg-plate motion-reduce:animate-none" />
        <div className="h-72 animate-pulse rounded-card bg-plate motion-reduce:animate-none" />
      </div>
      <div className="space-y-8">
        <div className="h-56 animate-pulse rounded-card bg-plate motion-reduce:animate-none" />
        <div className="h-32 animate-pulse rounded-card bg-plate motion-reduce:animate-none" />
      </div>
    </div>
  );
}

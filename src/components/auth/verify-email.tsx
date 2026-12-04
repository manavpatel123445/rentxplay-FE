"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink, Spinner } from "@/components/ui/button";
import { verifyEmailLink, type VerifyResult } from "@/lib/auth/email-link-actions";
import { AuthHeading } from "./auth-heading";
import { LinkProblem } from "./link-problem";
import { ResendVerification } from "./resend-verification";

/**
 * Confirms the email from the link: POSTs the token once (a Server Action, which calls the API),
 * never as a GET, so link scanners and prefetches can't use it up. Then takes the token out of the
 * address bar, so it isn't left in the history.
 * `initial`: a problem found before calling the API (no token in the link).
 */
export function VerifyEmail({ token, loggedIn, initial }: { token: string | null; loggedIn: boolean; initial?: VerifyResult }) {
  const [result, setResult] = useState<VerifyResult | null>(initial ?? null);
  const started = useRef(false);

  function run() {
    setResult(null);
    void verifyEmailLink(token)
      .then(setResult)
      .catch(() =>
        setResult({ status: "error", message: "We couldn't reach GearLoop just now. Check your connection, then try again." }),
      );
  }

  useEffect(() => {
    // Once only, even when React runs effects twice in development: a link works one time.
    if (started.current || initial) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The token has done its job (or can't): take it out of the address bar and the history.
  useEffect(() => {
    if (result && window.location.search) window.history.replaceState(window.history.state, "", "/verify-email");
  }, [result]);

  if (!result) {
    return (
      <div role="status">
        <AuthHeading title="Verifying your email…" intro="This takes a moment." />
        <Spinner className="mt-8 size-6 text-action" />
      </div>
    );
  }

  if (result.status === "verified") {
    return (
      <div role="status">
        <AuthHeading
          title="Email verified"
          intro={result.email ? `${result.email} is confirmed. Thanks!` : "Your email is confirmed. Thanks!"}
        />
        <ButtonLink href={loggedIn ? "/account" : "/login"} size="lg" className="mt-8">
          {loggedIn ? "Continue to your account" : "Log in to continue"}
        </ButtonLink>
      </div>
    );
  }

  if (result.status === "invalid") {
    return (
      <LinkProblem message={result.message}>
        {loggedIn ? (
          <ResendVerification label="Send a new link" />
        ) : (
          <ButtonLink href="/login?next=/account">Log in to get a new link</ButtonLink>
        )}
      </LinkProblem>
    );
  }

  return (
    <div role="alert">
      <AuthHeading title="We couldn't verify your email" intro={result.message} />
      <Button type="button" className="mt-8" onClick={run}>
        Try again
      </Button>
    </div>
  );
}

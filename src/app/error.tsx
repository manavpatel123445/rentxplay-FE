"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

/**
 * Any screen that fails while loading. Says what happened and offers a retry, which re-renders
 * this part of the page. The digest matches the server log entry when the error came from the server.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  useEffect(() => {
    // TODO(observability): send to Sentry once it is set up (PRD NFR).
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="type-condensed text-5xl font-extrabold">This page didn&apos;t load</h1>
      <p className="mt-3 text-ink-soft">
        Something went wrong on our side. Try again, and if it keeps happening, come back in a few minutes.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <ButtonLink href="/" variant="quiet">
          Go to the home page
        </ButtonLink>
      </div>
      {digest && <p className="mt-6 text-xs text-ink-soft">Error reference: {digest}</p>}
    </div>
  );
}

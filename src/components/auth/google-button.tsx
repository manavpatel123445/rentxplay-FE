"use client";

import Script from "next/script";
import { useEffect, useRef, useState, useTransition } from "react";
import { OFFLINE_MESSAGE } from "@/components/ui/use-offline-guard";
import { GSI_SCRIPT } from "./google-identity";
import { FormError } from "./text-field";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
/** Nonces last 5 minutes on the server; get a new one before the old runs out. */
const NONCE_REFRESH_MS = 4 * 60 * 1000;
/** Google's button frame must have drawn (height > 0) this soon after renderButton, else it's blocked. */
const BUTTON_TIMEOUT_MS = 4000;
/** The script must have loaded this soon, else something (extension, in-app browser) is blocking it. */
const SCRIPT_TIMEOUT_MS = 10_000;
/** Google's widest button; the auth column is this wide too, so every row lines up. */
const MAX_WIDTH = 400;
const MIN_WIDTH = 200;

async function fetchNonce(): Promise<string> {
  const res = await fetch("/auth/google/nonce", { method: "POST", cache: "no-store" });
  const data: unknown = await res.json();
  if (res.ok && data && typeof data === "object" && "nonce" in data && typeof data.nonce === "string") return data.nonce;
  throw new Error("No nonce");
}

type CallbackResult = { redirectTo?: string; error?: string; unavailable?: boolean; login?: boolean };

/** Sign in (login, signup) posts to the callback; connect adds Google to the logged-in account. */
type Mode = "login" | "signup" | "connect";
const ENDPOINT: Record<Mode, string> = {
  login: "/auth/google/callback",
  signup: "/auth/google/callback",
  connect: "/auth/google/connect",
};

const BLOCKED: Record<Mode, string> = {
  login: "Google sign-in is blocked in this browser. Use your email, or try another browser.",
  signup: "Google sign-in is blocked in this browser. Use your email, or try another browser.",
  connect: "Google is blocked in this browser. Try another browser to connect it.",
};
const FAILED = "Continue with Google couldn't load. Reload the page to try again, or use your email.";

/** What the Google route answered: { redirectTo } or { error, unavailable?, login? }. */
function parseCallback(data: unknown): CallbackResult {
  if (!data || typeof data !== "object") return {};
  return {
    redirectTo: "redirectTo" in data && typeof data.redirectTo === "string" ? data.redirectTo : undefined,
    error: "error" in data && typeof data.error === "string" ? data.error : undefined,
    unavailable: "unavailable" in data && data.unavailable === true,
    login: "login" in data && data.login === true,
  };
}

const UNREACHABLE = "We couldn't reach GearLoop. Check your connection, then try again.";

/**
 * "Continue with Google" (Google Identity Services, popup + FedCM, never redirect mode). Google
 * draws its official button (outline, large, pill); we never restyle it. The ID token is posted to a
 * Route Handler (never a Server Action, whose arguments Next.js logs); the session tokens stay on
 * the server.
 *
 * States: "loading" shows a placeholder the button's size; "ready" shows Google's button;
 * "blocked" (script or button frame never appeared: an extension, in-app browser or network rule)
 * and "failed" (no nonce from our server) show one quiet line instead; "hidden" shows nothing (no
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID, or the API says Google sign-in is off). Google is initialised
 * once per page, and again only when the nonce changes.
 */
export function GoogleButton({ next, mode }: { next: string; mode: Mode }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "hidden" | "blocked" | "failed">("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  /** Bumped to get a fresh nonce and button after a try that didn't go through. */
  const [round, setRound] = useState(0);
  /** The nonce Google Sign-In was last initialised with. */
  const initializedNonceRef = useRef<string | null>(null);
  /**
   * A nonce request is in flight. With aliveRef, this makes React's development double-run
   * (mount, unmount, mount) fetch one nonce and initialise Google once.
   */
  const preparingRef = useRef(false);
  const aliveRef = useRef(false);
  const scriptReadyRef = useRef(false);
  /** Read by the Google callback, which is set up once per nonce, so it always sees the latest `next`. */
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  // A script that never loads (and never errors) counts as blocked too.
  useEffect(() => {
    if (!CLIENT_ID) return;
    const timer = setTimeout(() => {
      if (!scriptReadyRef.current) setState((s) => (s === "loading" ? "blocked" : s));
    }, SCRIPT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!scriptReady || !CLIENT_ID) return;
    const clientId = CLIENT_ID;
    aliveRef.current = true;
    let watch: ReturnType<typeof setInterval> | undefined;

    /** Ready once Google's button frame has drawn; blocked if it hasn't within BUTTON_TIMEOUT_MS. */
    function watchButton(slot: HTMLElement) {
      const started = Date.now();
      clearInterval(watch);
      watch = setInterval(() => {
        const frame = slot.querySelector('iframe[src*="accounts.google.com/gsi/button"]');
        if (frame && frame.getBoundingClientRect().height > 0) {
          clearInterval(watch);
          setState((s) => (s === "loading" ? "ready" : s));
        } else if (Date.now() - started > BUTTON_TIMEOUT_MS) {
          clearInterval(watch);
          setState((s) => (s === "loading" ? "blocked" : s));
        }
      }, 200);
    }

    async function prepare() {
      const google = window.google;
      const slot = slotRef.current;
      if (!google || !slot || preparingRef.current) return;
      preparingRef.current = true;
      let nonce: string;
      try {
        nonce = await fetchNonce();
      } catch {
        if (aliveRef.current) setState((s) => (s === "hidden" ? s : "failed"));
        return;
      } finally {
        preparingRef.current = false;
      }
      if (!aliveRef.current || nonce === initializedNonceRef.current) return;
      const first = initializedNonceRef.current === null;
      initializedNonceRef.current = nonce;
      google.accounts.id.initialize({
        client_id: clientId,
        nonce,
        ux_mode: "popup",
        use_fedcm_for_button: true,
        context: mode === "signup" ? "signup" : mode === "connect" ? "use" : "signin",
        callback: (response) => {
          const credential = response.credential;
          if (credential) signIn(credential);
        },
      });
      google.accounts.id.renderButton(slot, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        width: Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, slot.offsetWidth))),
      });
      if (first) watchButton(slot);
    }

    function signIn(credential: string) {
      startTransition(async () => {
        setError(null);
        if (!navigator.onLine) {
          setError(OFFLINE_MESSAGE);
          setRound((r) => r + 1);
          return;
        }
        let result: CallbackResult;
        try {
          const res = await fetch(ENDPOINT[mode], {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential, next: nextRef.current }),
            cache: "no-store",
          });
          result = parseCallback(await res.json());
        } catch {
          setError(UNREACHABLE);
          setRound((r) => r + 1);
          return;
        }
        const target = result.redirectTo;
        // Same-site paths only (the server already passed it through safeNext).
        if (target && target.startsWith("/") && !target.startsWith("//")) {
          // A full load, so the header and every server component read the new session.
          window.location.assign(target);
          return;
        }
        if (result.login) {
          // The account must log in with its password first; the login page fills in the email. A full
          // load (not router.push), so the form mounts fresh with it, also when already on /login.
          const login = new URL("/login", window.location.origin);
          login.searchParams.set("next", nextRef.current);
          window.location.assign(login);
          return;
        }
        if (result.unavailable) setState("hidden");
        setError(result.error ?? UNREACHABLE);
        // That nonce is used up: get a new one and set Google up again.
        setRound((r) => r + 1);
      });
    }

    void prepare();
    const timer = setInterval(() => void prepare(), NONCE_REFRESH_MS);
    return () => {
      aliveRef.current = false;
      clearInterval(timer);
      clearInterval(watch);
    };
  }, [scriptReady, mode, round]);

  const spacing = mode === "connect" ? "" : "mt-8";
  if (!CLIENT_ID || state === "hidden") {
    // Still say why, if the API turned Google off just now.
    return error ? (
      <div className={spacing}>
        <FormError message={error} />
      </div>
    ) : null;
  }

  const unusable = state === "blocked" || state === "failed";
  return (
    <div className={spacing}>
      <Script
        src={GSI_SCRIPT}
        strategy="lazyOnload"
        onReady={() => {
          scriptReadyRef.current = true;
          setScriptReady(true);
        }}
        onError={() => setState("blocked")}
      />
      {unusable ? (
        <p className="text-sm text-ink-soft">{state === "blocked" ? BLOCKED[mode] : FAILED}</p>
      ) : (
        <div className="relative" aria-busy={pending || state === "loading"}>
          {/* Google draws its button in here, at the slot's full width (200–400px), left-aligned. */}
          <div ref={slotRef} className="flex min-h-11 w-full justify-start" />
          {state === "loading" && <div aria-hidden className="absolute inset-0 animate-pulse rounded-full bg-plate motion-reduce:animate-none" />}
          {pending && (
            <p role="status" className="absolute inset-0 grid place-items-center rounded-full bg-card/90 text-sm font-semibold">
              {mode === "connect" ? "Connecting Google…" : "Signing you in with Google…"}
            </p>
          )}
        </div>
      )}
      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
      {mode !== "connect" && !unusable && (
        <p className="mt-6 flex items-center gap-3 text-sm text-ink-soft" aria-hidden>
          <span className="h-px flex-1 bg-rule" />
          or use your email
          <span className="h-px flex-1 bg-rule" />
        </p>
      )}
    </div>
  );
}

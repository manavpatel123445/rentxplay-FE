import "server-only";

/**
 * A small fixed-window rate limiter kept in this server process's memory. Good enough for the demo
 * and a single instance; with several instances (or once the API exists) move it to a shared store
 * such as Redis, or let the API enforce it.
 */
const windows = new Map<string, { count: number; resetAt: number }>();
/** Drop expired windows now and then, so the map can't grow without bound. */
const SWEEP_AT = 5_000;

/** True if `key` may act now; counts the attempt. At most `limit` attempts per `windowMs`. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (windows.size > SWEEP_AT) {
    for (const [k, w] of windows) if (w.resetAt <= now) windows.delete(k);
  }
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

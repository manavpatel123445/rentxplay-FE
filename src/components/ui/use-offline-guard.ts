import { useEffect, useState, type FormEvent } from "react";

export const OFFLINE_MESSAGE = "You're offline, so this didn't send. Check your connection, then try again.";

/**
 * Stops a form from sending while the device is offline, and says so, instead of failing into the
 * page's error screen. Pass `guard` as the form's onSubmit; the message clears once back online.
 */
export function useOfflineGuard() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const online = () => setOffline(false);
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, []);

  function guard(event: FormEvent<HTMLFormElement>) {
    if (navigator.onLine) {
      setOffline(false);
      return;
    }
    event.preventDefault();
    setOffline(true);
  }

  return { offlineError: offline ? OFFLINE_MESSAGE : null, guard };
}

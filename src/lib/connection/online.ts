// Whether the device has a connection, for every screen that has to say so calmly: the notice on every
// page (components/shared/ConnectionNotice.tsx), a quiz that could not open (PlayLayer), the error
// screen (app/error.tsx).
//
// The browser's own word is not enough to say "You're offline": Safari's flag can read false while the
// network works (seen in the iPhone Simulator on a dev server, 2026-12-08, while a second Mac network
// interface came and went). So a screen says "offline" only when the flag is false AND Karman itself
// did not answer a small request (`reachable`). That request is made once per "offline" event, never
// while the flag is true: an online visitor sends nothing extra.
//
// Two readings, for two jobs:
//   - useOnline: the confirmed one, for words on screen.
//   - useBrowserOnline / isOnline: the browser's flag as it is, for "try again when the connection is
//     back" (it flips back when the device does) and for choosing words after a request really failed.
import { useSyncExternalStore } from "react";

/** How long the connection must be gone before any screen says so: a blip under this is never shown. */
export const OFFLINE_GRACE_MS = 800;

/** How long "You're offline" stays up: long enough to read, never a fixture over the page. */
export const OFFLINE_SHOWN_MS = 5000;

/** How long "Back online" stays up once the connection returns. */
export const BACK_SHOWN_MS = 2400;

/** How long a wait may run before the screen offers a way out. */
export const SLOW_WAIT_MS = 6000;

/** The small request that asks Karman whether it can be reached: a public page, never answered by the
 *  service worker (public/sw.js only answers page loads) nor by any cache (`no-store`). */
export const PROBE_URL = "/offline";

/** A probe that has not been answered by now counts as no connection. */
export const PROBE_TIMEOUT_MS = 3000;

export type Notice = "none" | "offline" | "back";

/** The browser's flag: false only when the browser says there is no connection. */
export function isOnline(
  nav: Pick<Navigator, "onLine"> | undefined = globalThis.navigator
): boolean {
  return nav?.onLine !== false;
}

/** Whether Karman answers at all. Any HTTP answer (200, 401, 404, 500) proves the network is there.
 *  Only a request that never reached a server (a TypeError) or one unanswered after `timeoutMs` says
 *  it is not. A request cancelled by someone else (an AbortError: the page is leaving) is no evidence,
 *  so it reads as reachable. */
export async function reachable(
  fetcher: typeof fetch = globalThis.fetch,
  timeoutMs = PROBE_TIMEOUT_MS
): Promise<boolean> {
  const own = new AbortController();
  const timer = setTimeout(() => own.abort(), timeoutMs);
  try {
    await fetcher(PROBE_URL, {
      method: "HEAD",
      cache: "no-store",
      credentials: "omit",
      signal: own.signal,
    });
    return true;
  } catch (e) {
    if (own.signal.aborted) return false; // our own time limit: no answer in time
    return !(e instanceof TypeError);
  } finally {
    clearTimeout(timer);
  }
}

// The confirmed state, shared by every screen on the page.
let confirmedOffline = false;
let probing = false;
/** Bumped whenever the flag returns, so a probe begun before that cannot say "offline" after it. */
let generation = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

/** Looks once: the flag true clears "offline"; the flag false starts one probe, unless one is running
 *  or "offline" is already confirmed. */
function check() {
  if (isOnline()) {
    generation += 1;
    probing = false;
    if (confirmedOffline) {
      confirmedOffline = false;
      tell();
    }
    return;
  }
  if (confirmedOffline || probing) return;
  probing = true;
  const asked = generation;
  void reachable().then((answered) => {
    if (asked !== generation) return;
    probing = false;
    if (!answered && !isOnline()) {
      confirmedOffline = true;
      tell();
    }
  });
}

/** A page restored from the back/forward cache missed the events of its frozen time: look again. */
const onPageShow = (e: PageTransitionEvent) => {
  if (e.persisted) check();
};

function subscribeConfirmed(onChange: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    window.addEventListener("pageshow", onPageShow);
    check();
  }
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
    if (listeners.size > 0) return;
    window.removeEventListener("online", check);
    window.removeEventListener("offline", check);
    window.removeEventListener("pageshow", onPageShow);
  };
}

/** Whether to say the connection is gone: false only once the browser says so AND Karman did not
 *  answer. The server and the first draw always say "online", so nothing flashes. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeConfirmed,
    () => !confirmedOffline,
    () => true
  );
}

function subscribeFlag(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** The browser's flag, live: for "open it again when the connection is back". */
export function useBrowserOnline(): boolean {
  return useSyncExternalStore(
    subscribeFlag,
    () => isOnline(),
    () => true
  );
}

/** Forget the confirmed state (tests). */
export function resetConnection() {
  confirmedOffline = false;
  probing = false;
  generation += 1;
}

/** What the notice shows next. "Back online" is only ever said after "offline" was really shown. */
export function nextNotice(shown: Notice, online: boolean): Notice {
  if (!online) return "offline";
  return shown === "offline" ? "back" : shown;
}

/** The sentence for a request that failed: one for no connection, one for everything else. */
export function failedToReach(online: boolean = isOnline()): string {
  return online ? COULD_NOT_REACH : OFFLINE_WAIT;
}

export const COULD_NOT_REACH = "We could not reach Karman. Try again.";
export const OFFLINE_WAIT = "You're offline. This will open on its own when you're back.";

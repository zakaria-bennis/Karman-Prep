// Whether the device has a connection, for every screen that has to say so calmly: the notice on every
// page (components/shared/ConnectionNotice.tsx), a quiz that could not open (PlayLayer), the error
// screen (app/error.tsx). The browser's own word is taken as it is: "offline" is certain, "online" only
// means a network is attached, so a failed request is still a failed request.
import { useSyncExternalStore } from "react";

/** How long the connection must be gone before any screen says so: a blip under this is never shown. */
export const OFFLINE_GRACE_MS = 800;

/** How long "You're offline" stays up: long enough to read, never a fixture over the page. */
export const OFFLINE_SHOWN_MS = 5000;

/** How long "Back online" stays up once the connection returns. */
export const BACK_SHOWN_MS = 2400;

/** How long a wait may run before the screen offers a way out. */
export const SLOW_WAIT_MS = 6000;

export type Notice = "none" | "offline" | "back";

/** True unless the browser is certain there is no connection. */
export function isOnline(
  nav: Pick<Navigator, "onLine"> | undefined = globalThis.navigator
): boolean {
  return nav?.onLine !== false;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** The connection, live. The server and the first draw always say "online", so nothing flashes. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isOnline(),
    () => true
  );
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

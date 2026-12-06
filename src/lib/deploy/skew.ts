// A page opened before a deploy keeps the old build's code. When it asks the server for a piece of
// that code (a script chunk) or calls a Server Action the new build no longer has, the request fails.
// Next.js handles page changes itself once next.config.mjs sets `deploymentId` (a newer server makes
// it load the page fresh); these helpers catch what is left: a chunk (script or stylesheet) that will
// not load, and a Server Action the server no longer knows. The page is reloaded once, so it comes back on the
// new build, instead of showing an error. A second reload within RELOAD_GAP_MS is never made, so a
// page that fails again straight after its reload shows the error screen instead of looping
// (incident 2026-12-05: the founder's portal showed the last-resort error page after a deploy).

/** The key in sessionStorage that remembers when the last reload was made. */
export const RELOAD_KEY = "kp:deploy-reload";

/** No second reload within this long, whatever happens. */
export const RELOAD_GAP_MS = 60_000;

// The last, "Connection closed.", is React's error for a page's server answer that stopped halfway:
// what a page sees when the Worker answering it is replaced by a deploy mid-answer.
const SKEW_MESSAGE =
  /Failed to load chunk|Loading chunk [\w./-]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Server Action "[^"]*" was not found on the server|Failed to find Server Action|^Connection closed\.?$/i;

/** True for an error that means this page's code is older than the server's. */
export function isSkewError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "ChunkLoadError" || name === "UnrecognizedActionError") return true;
  return typeof message === "string" && SKEW_MESSAGE.test(message);
}

/** True when a request was a Server Action call (Next.js's `Next-Action` request header) and the
 *  server answered that it does not know the action (`x-nextjs-action-not-found: 1`): the page is
 *  older than the server. Judged on every answer, so it counts even when the page's own code catches
 *  the failure (and would otherwise show its own error, however often the student tries). Page
 *  changes are left to Next.js, which loads the new page itself when the deployment differs. */
export function actionNotFound(requestHeaders: Headers, responseHeaders: Headers): boolean {
  return (
    requestHeaders.has("next-action") && responseHeaders.get("x-nextjs-action-not-found") === "1"
  );
}

/** Whether a reload is allowed now, given the time of the last one as kept (or null). */
export function mayReload(kept: string | null, now: number): boolean {
  const at = Number(kept);
  if (!kept || !Number.isFinite(at)) return true;
  // a clock set back counts as a reload just made
  return now - at >= RELOAD_GAP_MS;
}

export interface ReloadDeps {
  storage: Pick<Storage, "getItem" | "setItem"> | null;
  now: number;
  reload: () => void;
}

/** Reloads the page unless a reload was made within RELOAD_GAP_MS. True when it reloaded. Never
 *  reloads without storage to remember it in (it could not promise a single reload). */
export function reloadOnce({ storage, now, reload }: ReloadDeps): boolean {
  if (!storage) return false;
  try {
    if (!mayReload(storage.getItem(RELOAD_KEY), now)) return false;
    storage.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}

/** Set once this page has asked for its reload: a second error (or an effect run twice) while the
 *  reload is on its way is told it reloaded, so no error screen shows in between. */
let reloading = false;

/** The browser's own reloadOnce, for components. True when it reloaded or a reload is already on
 *  its way; false on the server. */
export function reloadPageOnce(): boolean {
  if (typeof window === "undefined") return false;
  if (reloading) return true;
  // offline, a reload would only show the browser's own offline page
  if (navigator.onLine === false) return false;
  let storage: Storage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  reloading = reloadOnce({ storage, now: Date.now(), reload: () => window.location.reload() });
  return reloading;
}

/** Reloads once when `error` means the page's code is out of date. True when it reloaded. */
export function recoverFromSkew(error: unknown): boolean {
  return isSkewError(error) && reloadPageOnce();
}

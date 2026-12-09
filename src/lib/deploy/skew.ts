// A page opened before a deploy keeps the old build's code. When it asks the server for a piece of
// that code (a script chunk) or calls a Server Action the new build no longer has, the request fails.
// Next.js handles page changes itself once next.config.mjs sets `deploymentId` (a newer server makes
// it load the page fresh); these helpers catch what is left: a chunk (script or stylesheet) that will
// not load, and a Server Action the server no longer knows. The page is reloaded once, so it comes
// back on the new build, instead of showing an error (incident 2026-12-05: the founder's portal
// showed the last-resort error page after a deploy).
//
// A reload is never made:
//   - a second time within RELOAD_GAP_MS (a page that fails again straight after its reload shows the
//     error screen instead of looping);
//   - while a quiz or exam is on screen ([data-quiz-shell], QuizShell.tsx): some of its state lives
//     only in the browser (a time trial's answers and clock, the exam's last 15 seconds of answers,
//     a strategy quiz), so the error screen shows instead;
//   - while the page is leaving (a link, a redirect to sign-in or to Stripe's checkout is under way):
//     the reload would cancel it;
//   - offline, or without sessionStorage to remember it in.

/** The key in sessionStorage that remembers when the last reload was made. */
export const RELOAD_KEY = "kp:deploy-reload";

/** No second reload within this long, whatever happens. */
export const RELOAD_GAP_MS = 60_000;

/** A reload asked for and not under way after this long was stopped (a leave prompt the student
 *  answered "stay"): the page then behaves as if none was asked. */
export const RELOAD_SETTLE_MS = 3_000;

/** After the page starts leaving, no reload for this long (the new page may be slow to answer). */
export const LEAVING_MS = 15_000;

const SKEW_MESSAGE =
  /Failed to load chunk|Loading chunk [\w./-]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Server Action "[^"]*" was not found on the server|Failed to find Server Action/i;

/** React's error for a page's server answer that stopped halfway: what a page sees when the Worker
 *  answering it is replaced by a deploy mid-answer, but also when a phone's network drops. */
const CUT_OFF = /^Connection closed\.?$/i;

/**
 * True for an error that means this page's code is older than the server's. `cutOff` also counts a
 * server answer cut off halfway; only the error screens pass it (the page is already broken there),
 * never the window-wide listener, which would otherwise reload a working page on a network blip.
 */
export function isSkewError(
  error: unknown,
  { cutOff = false }: { cutOff?: boolean } = {}
): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  if (name === "ChunkLoadError" || name === "UnrecognizedActionError") return true;
  if (typeof message !== "string") return false;
  return SKEW_MESSAGE.test(message) || (cutOff && CUT_OFF.test(message));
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

/** True while a quiz or exam is on screen (the shared quiz screen, QuizShell.tsx). */
export function quizOnScreen(doc: Document | undefined = globalThis.document): boolean {
  return !!doc?.querySelector?.("[data-quiz-shell]");
}

/** How the page is reloaded (tests put a stand-in here: a browser's own cannot be watched). */
export const pageReload = { run: () => window.location.reload() };

/** When this page asked for its reload (0: none): a second error, or an effect run twice, within
 *  RELOAD_SETTLE_MS is told it reloaded, so no error screen shows in between. */
let reloadAskedAt = 0;
/** When this page started leaving (0: it is not). */
let leavingAt = 0;
let watching = false;

/** Notes when the page starts leaving, and forgets it (and an asked reload) when the page shows
 *  again, as it does when the student stays or comes back from the browser's cache. Started as the
 *  page opens (DeploySafety), so a redirect under way is known before any error arrives. */
export function watchPage(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  window.addEventListener("beforeunload", () => {
    leavingAt = Date.now();
  });
  window.addEventListener("pagehide", () => {
    leavingAt = Date.now();
  });
  // a link or a form taking the browser to another page: Safari fires neither event above until the
  // new page answers, so a chunk refused meanwhile (the press's orb) reloaded the page over the link
  // (founder, 2026-12-08: two taps to the portal). Page changes inside the app stay in the document.
  const nav = (window as { navigation?: EventTarget }).navigation;
  nav?.addEventListener("navigate", (event) => {
    const e = event as Event & {
      destination?: { sameDocument?: boolean };
      downloadRequest?: unknown;
    };
    if (e.destination && !e.destination.sameDocument && !e.downloadRequest) leavingAt = Date.now();
  });
  window.addEventListener("pageshow", () => {
    leavingAt = 0;
    reloadAskedAt = 0;
  });
}

/** The browser's own reloadOnce, for components. True when it reloaded or a reload is already on
 *  its way; false on the server, and whenever a reload is not allowed (see the top of this file).
 *  `quizShown` defaults to what is on screen now; an error screen passes what was on screen when
 *  the error struck. */
export function reloadPageOnce({ quizShown }: { quizShown?: boolean } = {}): boolean {
  if (typeof window === "undefined") return false;
  watchPage();
  const now = Date.now();
  if (reloadAskedAt && now - reloadAskedAt < RELOAD_SETTLE_MS) return true;
  reloadAskedAt = 0;
  if (leavingAt && now - leavingAt < LEAVING_MS) return false;
  if (quizShown ?? quizOnScreen()) return false;
  // offline, a reload would only show the browser's own offline page
  if (navigator.onLine === false) return false;
  let storage: Storage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  const reloaded = reloadOnce({ storage, now, reload: () => pageReload.run() });
  if (reloaded) reloadAskedAt = now;
  return reloaded;
}

/** Reloads once when `error` means the page's code is out of date. True when it reloaded. For the
 *  window-wide listener: a cut-off answer does not count. */
export function recoverFromSkew(error: unknown): boolean {
  return isSkewError(error) && reloadPageOnce();
}

/** Forget this page's reload and leaving notes (tests only). */
export function forgetReloadState(): void {
  reloadAskedAt = 0;
  leavingAt = 0;
}

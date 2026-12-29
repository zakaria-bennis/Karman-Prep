// A page opened before a deploy keeps the old build's code. When it asks the server for a piece of
// that code (a script chunk) or calls a Server Action the new build no longer has, the request fails.
// Next.js handles page changes itself once next.config.mjs sets `deploymentId` (a newer server makes
// it load the page fresh); these helpers catch what is left: a chunk (script or stylesheet) that will
// not load, and a Server Action the server no longer knows. The page is reloaded once, so it comes
// back on the new build, instead of showing an error (incident 2026-12-05: the founder's portal
// showed the last-resort error page after a deploy).
//
// A failed chunk alone is weak proof: Safari also refuses a new script while a page change is pending
// (founder, 2026-12-08: the gold button reloaded the home page over the portal it was opening). So the
// window-wide listener reloads for a chunk only once the server confirms a different build
// (GET /api/build against this page's own KP_BUILD_ID); a Server Action the server says it does not
// know is confirmation in itself.
//
// A reload is never made:
//   - a second time within RELOAD_GAP_MS (a page that fails again straight after its reload shows the
//     error screen instead of looping);
//   - while a quiz or exam is on screen ([data-quiz-shell], QuizShell.tsx): some of its state lives
//     only in the browser (a time trial's answers and clock, the exam's last 15 seconds of answers,
//     a strategy quiz), so the error screen shows instead;
//   - while the page is leaving (a link pressed, a form sent, a redirect to sign-in or to Stripe's
//     checkout under way): the reload would cancel it;
//   - offline, or without sessionStorage to remember it in;
//   - by itself on coming back to the page (refreshIfOld), while words typed in a field would be lost.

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
  // (founder, 2026-12-08: two taps to the portal). Read after the press has run its course: a page
  // change inside the app (Next.js's links, a form's Server Action) prevents the browser's own, and
  // stays in this document. The Navigation API says the same where it exists (recent Safari, Chrome).
  const after = (event: Event) =>
    window.setTimeout(() => {
      if (!event.defaultPrevented) leavingAt = Date.now();
    }, 0);
  window.addEventListener(
    "click",
    (event) => {
      if (leavesBy(event)) after(event);
    },
    true
  );
  window.addEventListener(
    "submit",
    (event) => {
      const form = event.target as HTMLFormElement | null;
      if (!form?.target || form.target === "_self") after(event);
    },
    true
  );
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

/** True for a click that will take this tab to another page if nothing prevents it: a plain press on
 *  a link, not one opening a new tab, a download, or a place on this same page. */
function leavesBy(event: Event): boolean {
  const e = event as MouseEvent;
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return false;
  let url: URL;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const here = url.origin === location.origin && url.pathname === location.pathname;
  return !(here && url.search === location.search && url.hash);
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

/** Where the server says which build it runs (src/app/api/build/route.ts). */
export const BUILD_PATH = "/api/build";

/** This page's build: next.config.mjs's KP_BUILD_ID, written into the page's code when it was built. */
const pageBuild = () => process.env.KP_BUILD_ID ?? "";

/** How long the server gets to say its build; no answer in time is no answer. */
export const BUILD_ASK_TIMEOUT_MS = 4_000;
/** After "the same build" (or no answer), the question is not asked again for this long. A rollout can
 *  answer from the old Worker for a moment while the new files are already served, so a chunk that
 *  still fails after this gap asks again and a real deploy is still caught. */
export const BUILD_ASK_GAP_MS = 10_000;

let buildAsk: Promise<boolean> | null = null;
let buildSameAt = -Infinity;

/** True only when the server answers with a build other than this page's. No answer, an error, or no
 *  build known on either side: false, so nothing is reloaded on a guess. Chunk failures that arrive
 *  together share one question; none is asked within BUILD_ASK_GAP_MS of a "no". */
export function buildChanged(): Promise<boolean> {
  const mine = pageBuild();
  if (!mine) return Promise.resolve(false);
  if (buildAsk) return buildAsk;
  if (Date.now() - buildSameAt < BUILD_ASK_GAP_MS) return Promise.resolve(false);
  buildAsk = askBuild(mine).then((changed) => {
    if (!changed) buildSameAt = Date.now();
    buildAsk = null;
    return changed;
  });
  return buildAsk;
}

async function askBuild(mine: string): Promise<boolean> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), BUILD_ASK_TIMEOUT_MS);
  try {
    const res = await fetch(BUILD_PATH, {
      cache: "no-store",
      credentials: "same-origin",
      signal: stop.signal,
    });
    if (!res.ok) return false;
    const { build } = (await res.json()) as { build?: unknown };
    return typeof build === "string" && build !== "" && build !== mine;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Coming back to a page asks for the build at most this often. */
export const LOOK_GAP_MS = 60_000;
let lookedAt = -Infinity;

const TYPED =
  'textarea, [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="hidden"], [type="button"], [type="submit"], [type="range"], [type="color"])';

/** True while a reload would lose something the person has put in: words in any field, or a card (Stripe's own
 *  frame, which cannot be read, so its being there is enough). */
export function wordsTyped(doc: Document = document): boolean {
  if (doc.querySelector('iframe[name^="__privateStripeFrame"][title*="payment" i]')) return true;
  return [...doc.querySelectorAll<HTMLElement>(TYPED)].some((el) =>
    ("value" in el ? String(el.value) : (el.textContent ?? "")).trim()
  );
}

/** For a page that comes back into view, or was opened from the browser's own store: if the server runs another build
 *  by now it reloads, before a press meets code that is gone (founder, 2026-12-28: a portal from before a publish,
 *  where nothing answered). True when it reloaded. */
export async function refreshIfOld(): Promise<boolean> {
  const now = Date.now();
  if (now - lookedAt < LOOK_GAP_MS || navigator.onLine === false) return false;
  lookedAt = now;
  if (!(await buildChanged())) return false;
  // read after the answer: a quiz may have opened, or a word been typed, while it was on its way
  if (document.hidden || wordsTyped()) {
    lookedAt = -Infinity;
    return false;
  }
  return reloadPageOnce();
}

/** A file of the page's own code that would not load: its tag's address. Null for anything else. */
export function codeFile(target: EventTarget | null): string | null {
  const el = target as (HTMLScriptElement & HTMLLinkElement) | null;
  const at = el?.tagName === "SCRIPT" ? el.src : el?.tagName === "LINK" ? el.href : "";
  return at && at.includes("/_next/static/") ? at : null;
}

/** A tag that failed is taken out of the page: Next.js waits on a tag it finds there, and one that has already failed
 *  never says so again, so what it should bring would be on its way for ever. */
export function dropFailedTags(): boolean {
  const entries = performance.getEntriesByType?.("resource") ?? [];
  const gone = new Set(
    entries
      .filter((e) => ((e as PerformanceResourceTiming).responseStatus ?? 0) >= 400)
      .map((e) => e.name)
  );
  let any = false;
  for (const el of gone.size ? document.head.querySelectorAll("script[src], link[href]") : []) {
    const at = codeFile(el);
    if (!at || !gone.has(at)) continue;
    el.remove();
    any = true;
  }
  return any;
}

/** A Server Action the server says it does not know: the server's own word that the build changed. */
const SERVER_SAID =
  /Server Action "[^"]*" was not found on the server|Failed to find Server Action/i;
function serverSaid(error: unknown): boolean {
  const { name, message } = (error ?? {}) as { name?: unknown; message?: unknown };
  return (
    name === "UnrecognizedActionError" || (typeof message === "string" && SERVER_SAID.test(message))
  );
}

/** Reloads once when `error` means the page's code is out of date and that is confirmed: by the error
 *  itself (a Server Action not found), or by the server running another build. True when it
 *  reloaded. For the window-wide listener: a cut-off answer does not count. */
export async function recoverFromSkew(error: unknown): Promise<boolean> {
  if (!isSkewError(error)) return false;
  if (!serverSaid(error) && !(await buildChanged())) return false;
  return reloadPageOnce();
}

/** Forget this page's reload and leaving notes (tests only). */
export function forgetReloadState(): void {
  reloadAskedAt = 0;
  buildAsk = null;
  buildSameAt = -Infinity;
  lookedAt = -Infinity;
  leavingAt = 0;
}

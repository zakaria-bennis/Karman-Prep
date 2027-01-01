// Errors in a visitor's browser, for the founder's error list (Sentry). This half is in every page's first code, so it
// is small: it listens, and keeps what it hears. The half that sends (browser-errors-send.ts, with Sentry's own code) is
// fetched only when something has gone wrong, and never before the page has loaded and the browser is idle. Most
// visitors never fetch it.
//
// What is sent, and what never is: browser-errors-clean.ts.
import { isSkewError } from "@/lib/deploy/skew";

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
/** As many errors as one page hands on. Of these, the other half sends each only once, and five at most. */
const MOST = 50;

/** Faults of the line, not of the page: a request that was stopped or that the network dropped. And a browser's own
 *  complaint about measuring, which harms nothing. */
const NOT_OURS = /^(Failed to fetch|Load failed|NetworkError|network error|ResizeObserver loop)/i;

/** Reports leave only the real site. A copy on a developer's computer reports only to a stand-in on that computer. */
export function reportsGo(dsn: string, page: string): boolean {
  try {
    return !LOCAL.test(page) || LOCAL.test(new URL(dsn).hostname);
  } catch {
    return false;
  }
}

/** Whether this is a fault of our own code that nobody has been told about yet. */
export function worthTelling(error: unknown): error is Error {
  if (!(error instanceof Error)) return false;
  // one the server made was reported there; the browser has only its number
  if ("digest" in error && error.digest) return false;
  if (error.name === "AbortError" || NOT_OURS.test(error.message)) return false;
  // an add-on of the browser, or no place at all
  if (!String(error.stack).includes("/_next/static/")) return false;
  return !isSkewError(error, { cutOff: true });
}

let told = 0;
let settled: Promise<void> | null = null;

/** Once the page has loaded and the browser has nothing else to do. */
function whenSettled(): Promise<void> {
  return (settled ??= new Promise((done) => {
    const idle = () =>
      "requestIdleCallback" in window
        ? window.requestIdleCallback(() => done(), { timeout: 5000 })
        : setTimeout(done, 1000);
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  }));
}

const canSend = () =>
  process.env.NODE_ENV === "production" && !!DSN && reportsGo(DSN, window.location.hostname);

/** Tells the founder's error list about an error, once the page has settled. An error screen calls this: what it
 *  catches never reaches the window. It never throws. */
export function reportError(error: unknown): void {
  try {
    if (!canSend() || told >= MOST || !worthTelling(error)) return;
  } catch {
    return; // an error can be made so that reading it breaks
  }
  told += 1;
  void whenSettled()
    .then(() => import("./browser-errors-send"))
    .then((send) => send.sendError(DSN, error))
    .catch(() => {}); // a report that cannot be sent is not worth a second fault
}

/** The quiz and the calculator hand their errors to Sentry themselves, and it drops them until it is set up. */
function readyForQuiz(path: string): void {
  if (!/^\/learn(\/|$)/.test(path) || !canSend()) return;
  void whenSettled()
    .then(() => import("./browser-errors-send"))
    .then((send) => send.start(DSN))
    .catch(() => {});
}

/** What was thrown, as an error with a place. A thrown sentence or object, and some of the browser's own errors, know no
 *  place, but the browser tells where they were thrown. What they say is never kept. */
export function withPlace(event: Pick<ErrorEvent, "error" | "filename" | "lineno" | "colno">) {
  const thrown: unknown = event.error;
  const isError = thrown instanceof Error;
  if ((isError && thrown.stack) || !event.filename) return thrown;
  const error = new Error(isError ? thrown.message : "");
  error.name = isError ? thrown.name : "ThrownValue"; // NO_ERROR in browser-errors-clean.ts, which is not in the first code
  error.stack = `Error\n    at ${event.filename}:${event.lineno}:${event.colno}`;
  return error;
}

// A promise that fails with a sentence or an object has no place anywhere, so it is not told: most of those come from
// add-ons and mail programs, and nobody could find the rest.
export function watchErrors(): void {
  window.addEventListener("error", (event) => reportError(withPlace(event)));
  window.addEventListener("unhandledrejection", (event) => reportError(event.reason));
  readyForQuiz(window.location.pathname);
}

/** A page change inside the site has begun. */
export function pageChanges(to: string): void {
  try {
    readyForQuiz(new URL(to, window.location.href).pathname);
  } catch {
    // an address that cannot be read is the router's to complain about
  }
}

// Sends an error from a visitor's browser to Sentry. Fetched by browser-errors.ts when there is something to send. Only
// Sentry's sender is used: none of the parts that watch presses, page changes, the console or the network.
import {
  BrowserClient,
  captureException,
  defaultStackParser,
  getCurrentScope,
  makeFetchTransport,
} from "@sentry/nextjs";
import { cleanEvent, codePath } from "./browser-errors-clean";

/** One page sends no more than this, whoever reports: the free plan holds 5,000 errors a month. */
const MOST = 5;
let started = false;

/** The code files this page loaded: its own scripts, and what its code fetched later. */
function filesHere(): Set<string> {
  const loaded = performance.getEntriesByType("resource").map((file) => file.name);
  const scripts = Array.from(document.scripts, (script) => script.src);
  return new Set([...loaded, ...scripts].map(codePath).filter(Boolean));
}

/** Sets Sentry up, once. Every report passes cleanEvent, also those the quiz and the calculator send themselves. */
export function start(dsn: string): void {
  if (started) return;
  started = true;
  const sent = new Set<string>();
  const client = new BrowserClient({
    dsn,
    integrations: [],
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    sendDefaultPii: false, // and so Sentry is told not to keep the visitor's internet address
    sendClientReports: false,
    environment: "production",
    beforeSend: (event) => {
      const clean = cleanEvent(event, {
        path: window.location.pathname,
        origin: window.location.origin,
        browser: navigator.userAgent,
        build: process.env.KP_BUILD_ID ?? "",
        files: filesHere(),
      });
      const same = JSON.stringify(clean?.exception);
      if (!clean || sent.size >= MOST || sent.has(same)) return null;
      sent.add(same);
      return clean;
    },
  });
  getCurrentScope().setClient(client);
  client.init();
}

export function sendError(dsn: string, error: Error): void {
  start(dsn);
  captureException(error);
}

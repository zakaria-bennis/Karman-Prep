// Sends an error from a visitor's browser to Sentry. Fetched by browser-errors.ts when there is something to send.
//
// Sentry's own code only listens here, because the quiz and the calculator hand their errors to it, and it reads the stack.
// It is given no way to send: when a part of it or of ours breaks, it would otherwise send a raw report past our list (a
// blind tester showed it). What leaves this page is the one fetch below, with a report built by browser-errors-clean.ts.
import {
  BrowserClient,
  captureException,
  defaultStackParser,
  getCurrentScope,
  type ErrorEvent,
  type EventHint,
} from "@sentry/nextjs";
import { codePath, placesOnly, reportOf } from "./browser-errors-clean";

/** One page sends no more than this, whoever reports: the free plan holds 5,000 errors a month. */
const MOST = 5;
let started = false;
const sent = new Set<string>();

/** The code files this page loaded: its own scripts, and what its code fetched later. Not one that failed to come. */
function filesHere(): Set<string> {
  const loaded = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const failed = new Set(loaded.filter((file) => file.responseStatus >= 400).map((f) => f.name));
  const scripts = Array.from(document.scripts, (script) => script.src);
  const here = [...loaded.map((file) => file.name), ...scripts].filter((name) => !failed.has(name));
  return new Set(here.map((name) => codePath(name, window.location.origin)).filter(Boolean));
}

/** Where Sentry takes reports, from its address for this site (`https://<key>@<host>/<project>`). */
function desk(dsn: string): string {
  const { protocol, host, username, pathname } = new URL(dsn);
  const project = pathname.split("/").filter(Boolean).pop();
  return `${protocol}//${host}/api/${project}/envelope/?sentry_version=7&sentry_key=${username}`;
}

function send(dsn: string, event: ErrorEvent, hint: EventHint): void {
  const thrown = hint.originalException;
  if (!(thrown instanceof Error)) return;
  const { name, message } = thrown;
  const report = reportOf(
    {
      name,
      words: message,
      places: defaultStackParser(placesOnly(thrown.stack, message)),
      labels: event.tags,
      maps: event.debug_meta?.images,
    },
    {
      path: window.location.pathname,
      origin: window.location.origin,
      browser: navigator.userAgent.slice(0, 300),
      build: process.env.KP_BUILD_ID ?? "",
      files: filesHere(),
    }
  );
  const same = JSON.stringify(report?.exception);
  if (!report || sent.size >= MOST || sent.has(same)) return;
  sent.add(same);
  const event_id = crypto.randomUUID().replaceAll("-", "");
  const now = new Date();
  const lines = [
    { event_id, sent_at: now.toISOString() },
    { type: "event" },
    { event_id, timestamp: now.getTime() / 1000, ...report },
  ];
  void fetch(desk(dsn), {
    method: "POST",
    body: lines.map((line) => JSON.stringify(line)).join("\n"),
    credentials: "omit",
    referrerPolicy: "strict-origin",
    keepalive: true, // also when the visitor leaves now
  }).catch(() => {});
}

/** Sets Sentry up, once, to listen. Every report passes here, also those of the quiz and the calculator. */
export function start(dsn: string): void {
  if (started) return;
  started = true;
  const client = new BrowserClient({
    dsn,
    integrations: [],
    stackParser: defaultStackParser,
    transport: () => ({ send: async () => ({}), flush: async () => true }),
    sendClientReports: false,
    beforeSend: (event, hint) => {
      try {
        send(dsn, event, hint);
      } catch {
        // a report that cannot be made is not sent
      }
      return null;
    },
  });
  getCurrentScope().setClient(client);
  client.init();
}

export function sendError(dsn: string, error: Error): void {
  start(dsn);
  captureException(error);
}

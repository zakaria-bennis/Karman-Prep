/*
 * Server only. One log line per quiz start, so `wrangler tail` shows where a start's wall time goes
 * (owner, 2026-12-04: "I need sub second quiz and question launches on all modes and skills"):
 *
 *   [start-timing] mode=endless total=812ms rows=304 steps=db:users 31,db:quiz_runs 44,...
 *
 * `timedStart` wraps a start; inside it, every database request the admin client makes
 * (src/lib/supabase/server.ts) is timed by `timedFetch`, and `timedStep` times any other step and
 * can say how many rows it read. Requests made at the same time overlap, so the steps can add up to
 * more than the total. Nothing about the student is logged: no ids, no emails, no question text;
 * a request is named by its table or function only.
 *
 * Cheap by design: outside a start nothing is recorded, and inside one a step costs two clock reads.
 * On a Cloudflare Worker the clock moves only across I/O, so a step's time is the time spent waiting
 * on it, which is the point; CPU time is in the tail's own cpuTime.
 */
import { AsyncLocalStorage } from "node:async_hooks";

type Step = { name: string; ms: number; rows?: number; failed?: boolean };
type Timing = { steps: Step[]; expired?: boolean; endsAt?: number };

const timings = new AsyncLocalStorage<Timing>();
const clock = () => performance.now();

/** The log line for a finished start (exported for its test). */
export function startTimingLine(
  mode: string,
  totalMs: number,
  steps: readonly Step[],
  failed: boolean
): string {
  const rows = steps.reduce((n, s) => n + (s.rows ?? 0), 0);
  const list = steps
    .map(
      (s) =>
        `${s.name} ${Math.round(s.ms)}${s.rows === undefined ? "" : `/${s.rows}`}${s.failed ? "!" : ""}`
    )
    .join(",");
  return `[start-timing] mode=${mode} total=${Math.round(totalMs)}ms rows=${rows}${
    failed ? " failed" : ""
  } steps=${list}`;
}

/** The most a quiz start may take. Past it the start fails with its usual message (Try again or
 *  Back) instead of holding the student on the loading screen (2026-12-06: a slow database held a
 *  Daily 10 start for 91 seconds). The pool read has its own, shorter limit (POOL_READ_LIMIT_MS);
 *  this leaves room for the reads before and after it. */
export const START_LIMIT_MS = 9000;

/** A start that ran past START_LIMIT_MS. */
export class StartTimeoutError extends Error {
  constructor() {
    super("The start ran out of time");
    this.name = "StartTimeoutError";
  }
}

/** Throws when the start this runs in has already run out of time: called before a start saves its
 *  run, so a start the student already saw fail never leaves an open run behind (a retry would make a
 *  second). Does nothing outside a start. */
export function assertStartLive(): void {
  if (timings.getStore()?.expired) throw new StartTimeoutError();
}

/** When the start this runs in runs out of time (a Date.now() time); undefined outside a start. */
export function startEndsAt(): number | undefined {
  return timings.getStore()?.endsAt;
}

/** Runs one quiz start, at most `limitMs`, and logs its line when it ends, failed or not. */
export async function timedStart<T>(
  mode: string,
  work: () => Promise<T>,
  limitMs: number = START_LIMIT_MS
): Promise<T> {
  const timing: Timing = { steps: [], endsAt: Date.now() + limitMs };
  const started = clock();
  let failed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        // the work keeps running: whatever it would still write is refused (assertStartLive)
        timing.expired = true;
        reject(new StartTimeoutError());
      }, limitMs);
    });
    return await Promise.race([timings.run(timing, work), late]);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    clearTimeout(timer);
    try {
      console.log(startTimingLine(mode, clock() - started, timing.steps, failed));
    } catch {
      // a log line never breaks a start
    }
  }
}

/** Times `work` as a step of the start it runs in (and does nothing more outside one). `rows`
 *  says how many rows it read. */
export async function timedStep<T>(
  name: string,
  work: () => PromiseLike<T>,
  rows?: (value: T) => number | undefined
): Promise<T> {
  const timing = timings.getStore();
  if (!timing) return work();
  const started = clock();
  try {
    const value = await work();
    let count: number | undefined;
    try {
      count = rows?.(value);
    } catch {
      count = undefined;
    }
    timing.steps.push({ name, ms: clock() - started, rows: count });
    return value;
  } catch (error) {
    timing.steps.push({ name, ms: clock() - started, failed: true });
    throw error;
  }
}

/** A request's name: its table, or rpc: and the function, from the Data API address. */
export function requestName(url: string): string {
  const path = url.split("?")[0];
  const at = path.indexOf("/rest/v1/");
  if (at === -1) return "db:other";
  const rest = path.slice(at + "/rest/v1/".length).split("/");
  return rest[0] === "rpc" ? `db:rpc:${rest[1] ?? ""}` : `db:${rest[0] || "other"}`;
}

/** The admin client's fetch: timed inside a start, plain otherwise. */
export const timedFetch: typeof fetch = (input, init) => {
  if (!timings.getStore()) return fetch(input, init);
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url;
  return timedStep(requestName(url), () => fetch(input, init));
};

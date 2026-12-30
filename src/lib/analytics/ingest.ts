// ============================================================
// The work behind POST /api/track, with its outside pieces passed in so it is unit-tested
// without Next or a database (ingest.test.ts): size limit, Zod validation, the consent gate
// per event, the limit per person or address, and what is written: a row for each step of a public-site
// visit, and small daily totals for everything else. An address is only counted by, in memory: it is
// never in a row.
// ============================================================

import type { Region } from "@/lib/consent/regions";
import { mayRecord } from "./consent";
import { batchSchema, cleanEvents, type CleanEvent } from "./events";
import { EVENTS_PER_MINUTE, MAX_BODY_BYTES, surfaceOf } from "./shared";
import { partOf } from "./parts";
import { EventLimiter } from "./rate-limit";

export interface AnalyticsRow {
  occurred_at: string;
  user_id: string | null;
  anonymous_id: string | null;
  session_id: string | null;
  surface: "site" | "server";
  path: string | null;
  name: string;
  props: Record<string, unknown>;
  referrer_host?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  device?: string | null;
}

/** One daily total to add to: no person, device or visit on it. */
export interface Count {
  name: string;
  key: string;
  n: number;
  /** Seconds, or for `speed` milliseconds. */
  amount: number;
}

/** The public-site events kept as rows, because the order of one visit is the point of them. */
const ROWS = new Set<string>([
  "page_view",
  "page_time",
  "cta_click",
  "signup",
  "form_step",
  "missing_page",
]);

/** What one event adds to the day's totals. */
function countOf({ name, path, props }: CleanEvent): Count | null {
  const add = (total: string, key: string, n: number, amount = 0) => ({
    name: total,
    key: key.slice(0, 80),
    n,
    amount,
  });
  const page = surfaceOf(path) === "portal" ? "portal" : "page";
  const seconds = typeof props.seconds === "number" ? props.seconds : 0;
  switch (name) {
    case "page_view":
      return add(page, partOf(path), 1);
    case "page_time":
      return add(page, partOf(path), 0, seconds);
    case "form_step":
      return add("step", `${props.form}:${props.step}:${props.kind}`, 1, seconds);
    case "speed":
      return props.action === "page_open"
        ? add("speed", partOf(path), 1, props.ms as number)
        : add("speed", String(props.action), 1, props.ms as number);
    case "ui_click":
      return add("click", String(props.target), 1);
    case "page_error":
      return add("error", partOf(path), 1);
    case "calculator_opened":
      return add("calculator", "opened", 1);
    default:
      return null;
  }
}

/** The same total once, however many events add to it. */
function totals(events: CleanEvent[]): Count[] {
  const all = new Map<string, Count>();
  for (const c of events.map(countOf)) {
    if (!c) continue;
    const id = `${c.name} ${c.key}`;
    const had = all.get(id);
    if (had) {
      had.n += c.n;
      had.amount += c.amount;
    } else all.set(id, c);
  }
  return [...all.values()];
}

export interface IngestRequest {
  /** The raw body text. */
  body: string;
  /** Signed-in Clerk user id, or null. */
  userId: string | null;
  /** The visitor's address: what a signed-out visitor is counted by. */
  address: string;
  consentCookie: string | null;
  region: Region;
  dnt: string | null;
  gpc: string | null;
}

export interface IngestResult {
  status: 200 | 400 | 413;
  recorded: number;
  dropped: number;
  rows: AnalyticsRow[];
  counts: Count[];
}

const sharedLimiter = new EventLimiter();

export function ingest(
  req: IngestRequest,
  opts: { now?: number; limiter?: EventLimiter } = {}
): IngestResult {
  const now = opts.now ?? Date.now();
  const limiter = opts.limiter ?? sharedLimiter;
  if (new TextEncoder().encode(req.body).length > MAX_BODY_BYTES) {
    return { status: 413, recorded: 0, dropped: 0, rows: [], counts: [] };
  }
  let json: unknown;
  try {
    json = JSON.parse(req.body);
  } catch {
    return { status: 400, recorded: 0, dropped: 0, rows: [], counts: [] };
  }
  const parsed = batchSchema.safeParse(json);
  if (!parsed.success) return { status: 400, recorded: 0, dropped: 0, rows: [], counts: [] };
  const batch = parsed.data;

  const events = cleanEvents(batch, now);
  const gate = {
    cookie: req.consentCookie,
    region: req.region,
    dnt: req.dnt,
    gpc: req.gpc,
    signedIn: !!req.userId,
  };
  const allowed = events.filter((e) => mayRecord(surfaceOf(e.path), gate));
  const [key, most] = req.userId
    ? [`person:${req.userId}`, EVENTS_PER_MINUTE.person]
    : [`address:${req.address}`, EVENTS_PER_MINUTE.address];
  const granted = allowed.length ? limiter.take(key, allowed.length, most, now) : 0;
  const kept = allowed.slice(0, granted);

  let entryUsed = false;
  const steps = kept.filter(
    (e) => batch.anonymousId && batch.sessionId && surfaceOf(e.path) === "site" && ROWS.has(e.name)
  );
  const rows: AnalyticsRow[] = steps.map((e) => {
    const row: AnalyticsRow = {
      occurred_at: e.occurredAt,
      user_id: req.userId,
      anonymous_id: batch.anonymousId ?? null,
      session_id: batch.sessionId ?? null,
      surface: "site",
      path: e.path,
      name: e.name,
      props: e.props,
      device: batch.device ?? null,
    };
    // Where the visit came from goes on its first public-site page view only.
    if (batch.entry && !entryUsed && e.name === "page_view") {
      entryUsed = true;
      row.referrer_host = batch.entry.referrerHost?.toLowerCase() ?? null;
      row.utm_source = batch.entry.utmSource ?? null;
      row.utm_medium = batch.entry.utmMedium ?? null;
      row.utm_campaign = batch.entry.utmCampaign ?? null;
    }
    return row;
  });

  return {
    status: 200,
    recorded: kept.length,
    dropped: batch.events.length - kept.length,
    rows,
    counts: totals(kept),
  };
}

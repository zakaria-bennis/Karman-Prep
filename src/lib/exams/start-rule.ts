/*
 * When a full-length exam may be started (founder, 2026-12-19). Any day of the week, with two limits:
 *
 *   - At most three exams in any 7 days. The 7 days are counted to the minute from each start: an exam
 *     started on Monday at 4:10 pm stops counting the next Monday at 4:10 pm. No time zone is involved.
 *     Every exam started counts, the placement exam too.
 *   - A Cohort or Private student may not start one on the day of a class or a tutoring session ("any
 *     day, just not the same day as their session"). The day is the student's own calendar day, in the
 *     time zone saved on their account (Central until one is known).
 *
 * The placement exam is never held back: it is how a new student is placed. Once started, an exam runs
 * its full time. An admin or development test switch opens an exam whatever the limits say.
 * Pure: no clock or database here, so it can be tested.
 */
import type { PlanId } from "@/lib/plans/catalog";

export const EXAMS_PER_WEEK = 3;
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const FALLBACK_TIME_ZONE = "America/Chicago";

/** The zone if this runtime knows it, else null. */
export function validTimeZone(zone: string | null | undefined): string | null {
  if (!zone || zone.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(0);
    return zone;
  } catch {
    return null;
  }
}

/** Plans with live classes or tutoring sessions: the session-day rule is theirs. */
export const hasSessions = (planId: PlanId) => planId === "cohort" || planId.startsWith("private-");

export type WeekCount = {
  limit: number;
  /** Exams started in the last 7 days. */
  used: number;
  left: number;
  /** With none left: the moment the next one may be started. */
  nextAt: Date | null;
};

/** How many of the week's exams are used, from the times sittings were started. */
export function weekCount(
  startedAt: readonly (string | Date)[],
  now: Date,
  limit = EXAMS_PER_WEEK
): WeekCount {
  const since = now.getTime() - WEEK_MS;
  const recent = startedAt
    .map((at) => new Date(at).getTime())
    .filter((at) => Number.isFinite(at) && at > since && at <= now.getTime())
    .sort((a, b) => a - b);
  const used = recent.length;
  const left = Math.max(0, limit - used);
  // one more may start when enough of the oldest have left the 7 days
  const nextAt = left > 0 || limit <= 0 ? null : new Date(recent[used - limit] + WEEK_MS);
  return { limit, used, left, nextAt };
}

/** A moment's calendar day (YYYY-MM-DD) in a time zone. */
export function dayKey(at: Date | string | number, zone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: validTimeZone(zone) ?? FALLBACK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(at));
}

const nextDay = (key: string) =>
  new Date(Date.parse(`${key}T12:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

export type SessionStart = { at: string; kind: "class" | "session" };

export type SessionHold = {
  /** What is on today: a live class, or a tutoring session. */
  kind: "class" | "session";
  /** The first day after today with neither (YYYY-MM-DD, the student's own calendar). */
  opensOn: string;
};

/** Whether a class or session falls on the student's today, and the first day without one. */
export function sessionHold(
  sessions: readonly SessionStart[],
  now: Date,
  zone: string
): SessionHold | null {
  const today = dayKey(now, zone);
  const days = new Map<string, SessionStart["kind"]>();
  for (const s of sessions) {
    const key = dayKey(s.at, zone);
    // a class says more than a session when a day has both
    if (days.get(key) !== "class") days.set(key, s.kind);
  }
  const kind = days.get(today);
  if (!kind) return null;
  let opensOn = nextDay(today);
  for (let i = 0; i < 30 && days.has(opensOn); i++) opensOn = nextDay(opensOn);
  return { kind, opensOn };
}

/** Why a new exam cannot be started right now. */
export type StartHold =
  | { why: "week"; opensAt: Date }
  | { why: "session"; kind: SessionHold["kind"]; opensOn: string };

/** How a new exam would be started right now, or what holds it back. */
export function startCheck(input: {
  placement: boolean;
  testSwitch: boolean;
  week: WeekCount;
  session: SessionHold | null;
}): { opensWith: "open" | "test-switch"; hold: null } | { opensWith: null; hold: StartHold } {
  const hold: StartHold | null = input.placement
    ? null
    : input.week.nextAt
      ? { why: "week", opensAt: input.week.nextAt }
      : input.session
        ? { why: "session", ...input.session }
        : null;
  if (!hold) return { opensWith: "open", hold: null };
  if (input.testSwitch) return { opensWith: "test-switch", hold: null };
  return { opensWith: null, hold };
}

/** "Monday, 4:10 pm" in `zone`. */
export function dayTime(at: Date | string, zone: string): string {
  const d = new Date(at);
  const safe = validTimeZone(zone) ?? FALLBACK_TIME_ZONE;
  const day = new Intl.DateTimeFormat("en-US", { timeZone: safe, weekday: "long" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: safe,
    hour: "numeric",
    minute: "2-digit",
  })
    .format(d)
    .replace(/\s?AM/, " am")
    .replace(/\s?PM/, " pm");
  return `${day}, ${time}`;
}

/** "tomorrow", or "on Thursday": a day (YYYY-MM-DD) as said from `today` (YYYY-MM-DD). */
export function dayWord(day: string, today: string): string {
  if (day === nextDay(today)) return "tomorrow";
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" }).format(
    new Date(`${day}T12:00:00Z`)
  );
  return `on ${weekday}`;
}

/** What the server and the exam list say when a start is held back. */
export function holdWords(hold: StartHold, now: Date, zone: string): string {
  if (hold.why === "week")
    return `You have started ${EXAMS_PER_WEEK} full-length exams in the last 7 days. Your next one opens ${dayTime(hold.opensAt, zone)}.`;
  return `You have a ${hold.kind} today. Full-length exams open again ${dayWord(hold.opensOn, dayKey(now, zone))}.`;
}

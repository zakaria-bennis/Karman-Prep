/*
 * The rules of a student's live sessions (founder, 2026-11-07): booked sessions with move and cancel, and
 * workshops. Pure, so the page, the client pieces and the tests share one rule. Times are shown in the
 * student's own time zone.
 */

export const DEFAULT_TIME_ZONE = "America/Chicago";
/** Moving or cancelling a 1:1 is free until this many hours before it starts. */
export const CHANGE_WINDOW_HOURS = 24;
const HOUR_MS = 3_600_000;

export type BookedKind = "private" | "cohort";

export interface BookedSession {
  id: string;
  kind: BookedKind;
  title: string;
  start: string;
  end: string;
  tutorName: string | null;
  joinUrl: string | null;
  /** A 1:1 can move once, through the tutor's booking calendar. */
  canMove: boolean;
  /** Already moved once (the one free move is used). */
  moved: boolean;
  canCancel: boolean;
  /** Less than CHANGE_WINDOW_HOURS away: cancelling now uses up the session. */
  late: boolean;
  /** The tutor's booking calendar, for moving a 1:1 (eventTypeId null: not set up yet). */
  moveWith: { clerkId: string; name: string; eventTypeId: number | null } | null;
}

/** The most workshops a student is shown at once, the next ones first (founder, 2026-12-27). */
export const WORKSHOPS_SHOWN = 5;

/** Who teaches a workshop, as its students see them: a first name, and a photo when the site has one. */
export interface Teacher {
  name: string;
  photo: string | null;
}

/** A workshop: what it is about, when, and who teaches it. */
export interface Workshop {
  id: string;
  title: string;
  start: string;
  end: string;
  teacher: Teacher | null;
  /** Only with a saved spot. */
  joinUrl: string | null;
  /** Whether their spot is kept; null when that could not be read. */
  saved: boolean | null;
}

/** Join opens this many minutes before a session starts, and stays until it ends. */
export const JOIN_EARLY_MINUTES = 30;

/** Whether a session's Join button shows now (founder, 2026-11-08: join from the account). */
export function joinOpen(startIso: string, endIso: string, nowMs: number): boolean {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  return nowMs >= start - JOIN_EARLY_MINUTES * 60_000 && nowMs < end;
}

/** The way into a workshop: always through the portal, which notes the press (api/workshops/[id]/join). Null
 *  when it has no secure link. */
export const workshopJoin = (id: string, joinUrl: string | null): string | null =>
  joinUrl?.startsWith("https://") ? `/api/workshops/${id}/join` : null;

/** A valid IANA zone, or the default. */
export function safeTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** When a session is, in a time zone: a page of a calendar ("Jan", "3") with "Sunday, 5:00 PM" beside it, and
 *  the same in one line, "Sunday, January 3, 5:00 PM". */
export function whenOf(iso: string, tz: string) {
  const say = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...o, timeZone: tz }).format(new Date(iso));
  const weekday = say({ weekday: "long" });
  const time = say({ hour: "numeric", minute: "2-digit" });
  return {
    month: say({ month: "short" }),
    date: say({ day: "numeric" }),
    at: `${weekday}, ${time}`,
    full: `${weekday}, ${say({ month: "long", day: "numeric" })}, ${time}`,
  };
}

/** True when the session starts less than CHANGE_WINDOW_HOURS from now. */
export function insideChangeWindow(startIso: string, nowMs: number): boolean {
  return Date.parse(startIso) - nowMs < CHANGE_WINDOW_HOURS * HOUR_MS;
}

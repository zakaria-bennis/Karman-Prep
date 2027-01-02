// What became of a session, read from Zoom's own record and nothing else (founder, 2026-12-30: "Only the
// Zoom record"). Pure, tested.
//   held          the student and the tutor were in the room together, however late either came.
//   missed        the tutor was there from the start for WAIT_MINUTES, and the student never came.
//   tutor_absent  the student came, or waited at the door, and the tutor never did.
//   unclear       anything else. Nobody is charged or paid until the founder decides.
//   not_held      he decided it: the family keeps the hour.

/** How long a tutor waits, from the start, before a student who never comes has missed the session. */
export const WAIT_MINUTES = 15;
/** Clocks differ a little, and a line can drop for a moment. */
export const GRACE_MINUTES = 2;
/** Someone seen this long before the start was on their way to this session. */
export const EARLY_MINUTES = 60;
const MIN = 60_000;
/** A message Zoom could not hand over is sent again up to about two hours later. Until then nobody is found missing. */
export const LAST_WORD_MS = 130 * MIN;
/** A tutor may begin a session this long before its time. */
export const DOOR_MINUTES = 10;

/** Whether a session has begun, or may have: until then it can only be left, never ended or written about. */
export const begun = (start: string, now: number): boolean =>
  Date.parse(start) - DOOR_MINUTES * MIN <= now;

export type Outcome = "held" | "missed" | "tutor_absent" | "unclear" | "not_held";

export interface Visit {
  who: "student" | "tutor" | "other" | "room";
  what: "in" | "out" | "wait";
  at: string;
}

export type Why =
  | "no_record"
  | "unknown_name"
  | "tutor_not_there_long_enough"
  | "never_let_in"
  | "left_before"
  | "never_together"
  | "status_sent"
  | "another_led"
  | "not_seen";

export const WHY: Record<Why, string> = {
  no_record: "Zoom has no record of it",
  unknown_name: "Someone was there under a name we don't know",
  tutor_not_there_long_enough: `The tutor wasn't there for the first ${WAIT_MINUTES} minutes`,
  never_let_in: "The student waited at the door and wasn't let in",
  left_before: "The student left before it began",
  never_together: "They were there at different times",
  status_sent: "The tutor sent a status, but Zoom says the student never came",
  another_led: "Someone else led it",
  not_seen: "Zoom doesn't say whether they came",
};

export type Stay = { from: number; to: number };

/** One person's time in the room, on however many devices: from the first that came to the last that left. A
 *  stay with no end ends when the room closed, or with the session. */
function stays(visits: readonly Visit[], who: Visit["who"], end: number): Stay[] {
  // in the same second: a device comes before one leaves, and the room closes after both
  const turn = (v: Visit) => (v.who === "room" ? 2 : v.what === "in" ? 0 : 1);
  const mine = visits
    .filter((v) => (v.who === who && v.what !== "wait") || v.who === "room")
    .map((v) => ({ turn: turn(v), at: Date.parse(v.at) }))
    .sort((a, b) => a.at - b.at || a.turn - b.turn)
    // the same message told twice is one
    .filter((v, i, all) => !i || v.at !== all[i - 1].at || v.turn !== all[i - 1].turn);
  const out: Stay[] = [];
  let from = 0;
  let devices = 0;
  for (const v of mine) {
    if (v.turn === 0) {
      if (!devices) from = v.at;
      devices += 1;
    } else if (devices) {
      devices = v.turn === 2 ? 0 : devices - 1;
      if (!devices && v.at > from) out.push({ from, to: v.at });
    }
  }
  if (devices) out.push({ from, to: Math.max(end, from + MIN) });
  return out;
}

export const minutesIn = (list: readonly Stay[], from: number, to: number) =>
  list.reduce((n, s) => n + Math.max(0, Math.min(s.to, to) - Math.max(s.from, from)), 0) / MIN;

/** When someone came and when they last left, and how late they were, in whole minutes. */
export interface Came {
  from: string;
  to: string;
  late: number;
}
export interface Times {
  student: Came | null;
  tutor: Came | null;
  /** Someone under a name nobody knows. */
  other?: Came | null;
}

export type Slot = { start: string; end: string };

/** The stays that belong to the session: a room opened and closed before the start counts for nothing. */
export function within(visits: readonly Visit[], who: Visit["who"], { start, end }: Slot): Stay[] {
  const [a, b] = [Date.parse(start), Date.parse(end)];
  return stays(visits, who, b).filter((s) => s.to > a && s.from < b);
}

export function timesOf(visits: readonly Visit[], slot: Slot): Times {
  const came = (who: "student" | "tutor" | "other"): Came | null => {
    const list = within(visits, who, slot);
    if (!list.length) return null;
    return {
      from: new Date(list[0].from).toISOString(),
      to: new Date(list[list.length - 1].to).toISOString(),
      late: Math.max(0, Math.floor((list[0].from - Date.parse(slot.start)) / MIN)),
    };
  };
  return { student: came("student"), tutor: came("tutor"), other: came("other") };
}

/** The room was closed after the session began, and nobody has come into it since. */
export function roomClosed(visits: readonly Visit[], start: string): boolean {
  const last = (is: (v: Visit) => boolean) =>
    Math.max(0, ...visits.filter(is).map((v) => Date.parse(v.at)));
  const closed = last((v) => v.who === "room");
  return closed > Date.parse(start) && closed >= last((v) => v.what === "in");
}

export function judge(
  visits: readonly Visit[],
  slot: Slot,
  statusSent = false
): { outcome: Exclude<Outcome, "not_held">; why: Why | null } {
  const [start, end] = [Date.parse(slot.start), Date.parse(slot.end)];
  const [student, tutor, other] = (["student", "tutor", "other"] as const).map((w) =>
    within(visits, w, slot)
  );
  const early = start - EARLY_MINUTES * MIN;
  const seen = (who: Visit["who"], waiting: boolean) =>
    visits.some((v) => {
      const at = Date.parse(v.at);
      return v.who === who && (v.what === "wait") === waiting && at >= early && at < end;
    });
  const waited = seen("student", true);
  const unknown = other.length > 0 || seen("other", true);
  const unclear = (why: Why) => ({ outcome: "unclear" as const, why });

  if (student.length && tutor.length) {
    const together = student.some((a) => tutor.some((b) => a.from < b.to && b.from < a.to));
    return together ? { outcome: "held", why: null } : unclear("never_together");
  }
  // whoever is not known may be the one who is missing
  if (unknown) return unclear("unknown_name");
  if (!tutor.length)
    return student.length || waited ? { outcome: "tutor_absent", why: null } : unclear("no_record");
  if (waited) return unclear("never_let_in");
  if (seen("student", false)) return unclear("left_before");
  // they left it, so they were there: the word of their coming was lost
  const left = (v: Visit) => v.who === "student" && v.what === "out";
  if (
    visits.some(
      (v) => left(v) && Date.parse(v.at) >= end && Date.parse(v.at) <= end + EARLY_MINUTES * MIN
    )
  )
    return unclear("not_seen");
  const wait = start + WAIT_MINUTES * MIN;
  const onTime = tutor[0].from <= start + GRACE_MINUTES * MIN;
  if (!onTime || minutesIn(tutor, start, wait) < WAIT_MINUTES - GRACE_MINUTES)
    return unclear("tutor_not_there_long_enough");
  return statusSent ? unclear("status_sent") : { outcome: "missed", why: null };
}

// ---- how the portals name it ----

/** A booking's status as every screen reads it: its own, or what became of the session. */
export const shownStatus = (status: string, outcome: Outcome | undefined): string =>
  status !== "scheduled"
    ? status
    : outcome === "tutor_absent" || outcome === "not_held"
      ? "not_held"
      : outcome === "unclear"
        ? "unclear"
        : status;

/** No status is written for a session nobody taught. */
export const notTaught = (status: string | null | undefined): boolean =>
  status === "cancelled" || status === "no_show" || status === "not_held";

/** "4:03 to 5:00 PM, 3 minutes late" */
export function cameWords(c: Came, zone?: string): string {
  const say = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: zone,
    });
  const [a, b] = [say(c.from), say(c.to)];
  const same = a.slice(-2) === b.slice(-2);
  const late = c.late ? `, ${c.late} ${c.late === 1 ? "minute" : "minutes"} late` : "";
  return `${same ? a.slice(0, -3) : a} to ${b}${late}`;
}

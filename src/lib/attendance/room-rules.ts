// What became of a class or a workshop, read from Zoom's record of its room (founder, 2027-01-01: "attendance should
// really be taken by Zoom"). Pure, tested. Private sessions are in ./rules.ts, by the same thoughts:
//   held          its tutor was in the room with somebody, however late; or was there from the start for WAIT_MINUTES
//                 and nobody came.
//   tutor_absent  students came and no tutor did.
//   unclear       anything else, also another tutor leading it: an admin decides. Nobody is paid or marked until then.
// A student is missed only when the class was held, and nobody was in the room or at its door whom we don't know.
import {
  EARLY_MINUTES,
  GRACE_MINUTES,
  minutesIn,
  timesOf,
  WAIT_MINUTES,
  within,
  type Came,
  type Slot,
  type Stay,
  type Visit,
  type Why,
} from "./rules";

const MIN = 60_000;

export interface RoomVisit {
  who: "person" | "other" | "room";
  user_id: string | null;
  what: Visit["what"];
  at: string;
}

/** One person's visits and the room's, as the Private rules read them. */
export const visitsBy = (visits: readonly RoomVisit[], id: string): Visit[] =>
  visits.flatMap((v) =>
    v.who === "person" && v.user_id !== id
      ? []
      : [{ who: v.who === "person" ? "student" : v.who, what: v.what, at: v.at }]
  );

/** When someone came and last left, or null. */
export const cameOf = (visits: readonly RoomVisit[], id: string, slot: Slot): Came | null =>
  timesOf(visitsBy(visits, id), slot).student;

const meet = (a: readonly Stay[], b: readonly Stay[]) =>
  a.some((x) => b.some((y) => x.from < y.to && y.from < x.to));

interface Room {
  visits: readonly RoomVisit[];
  slot: Slot;
  /** users.id of whoever is set to lead it. */
  tutorId: string | null;
  /** Everyone else of ours who can lead one: tutors and admins. */
  staff: ReadonlySet<string>;
  /** Whose class it is. Left out for a workshop, which anyone can come to. Someone we know who isn't in the class
   *  counts for nothing: a tutor's room holds one class after another. */
  members?: ReadonlySet<string>;
}

const staysOf = (r: Room, id: string) => within(visitsBy(r.visits, id), "student", r.slot);

/** Seen before the class: in the room, or at its door. */
function seen(r: Room, is: (v: RoomVisit) => boolean, waiting: boolean) {
  const [from, to] = [Date.parse(r.slot.start) - EARLY_MINUTES * MIN, Date.parse(r.slot.end)];
  return r.visits.some((v) => {
    const at = Date.parse(v.at);
    return is(v) && (v.what === "wait") === waiting && at >= from && at < to;
  });
}
const stranger = (v: RoomVisit) => v.who === "other";
/** One who only stayed a moment from the class before is none of this one's. */
const strangers = (r: Room) =>
  within(
    r.visits.map((v) => ({ who: v.who === "person" ? "tutor" : v.who, what: v.what, at: v.at })),
    "other",
    r.slot
  ).filter(
    (s) =>
      s.from >= Date.parse(r.slot.start) || s.to > Date.parse(r.slot.start) + GRACE_MINUTES * MIN
  );

export interface RoomJudged {
  outcome: "held" | "tutor_absent" | "unclear";
  why: Why | null;
  /** Who led it, when Zoom shows it. */
  led: string | null;
}

export function judgeRoom(r: Room): RoomJudged {
  const people = [...new Set(r.visits.flatMap((v) => v.user_id ?? []))];
  const guests = people.filter(
    (id) => id !== r.tutorId && (r.members ? r.members.has(id) : !r.staff.has(id))
  );
  const unclear = (why: Why, led: string | null = null): RoomJudged => ({
    outcome: "unclear",
    why,
    led,
  });
  const unknown = strangers(r);
  const all = [...guests.flatMap((id) => staysOf(r, id)), ...unknown];
  const waited = seen(r, (v) => stranger(v) || guests.includes(v.user_id ?? ""), true);
  const tutor = r.tutorId ? staysOf(r, r.tutorId) : [];
  if (r.tutorId && tutor.length) {
    if (meet(tutor, all)) return { outcome: "held", why: null, led: r.tutorId };
    if (all.length) return unclear("never_together");
    if (waited) return unclear("never_let_in");
    const start = Date.parse(r.slot.start);
    const long =
      tutor[0].from <= start + GRACE_MINUTES * MIN &&
      minutesIn(tutor, start, start + WAIT_MINUTES * MIN) >= WAIT_MINUTES - GRACE_MINUTES;
    return long
      ? { outcome: "held", why: null, led: r.tutorId }
      : unclear("tutor_not_there_long_enough");
  }
  const others = people.filter(
    (id) => id !== r.tutorId && r.staff.has(id) && !r.members?.has(id) && staysOf(r, id).length
  );
  if (others.length)
    return others.length === 1 ? unclear("another_led", others[0]) : unclear("another_led");
  // whoever is not known may be the tutor
  if (unknown.length || seen(r, stranger, true)) return unclear("unknown_name");
  return guests.some((id) => staysOf(r, id).length) || waited
    ? { outcome: "tutor_absent", why: null, led: null }
    : unclear("no_record");
}

/** Whether a student was in a class that was held. `ledBy` was in the room by Zoom, or Zoom's record is not whole. */
export function judgeSeat(
  r: Room,
  studentId: string,
  ledBy: string | null
): "here" | "missed" | Why {
  const mine = (v: RoomVisit) => v.user_id === studentId;
  const [start, end] = [Date.parse(r.slot.start), Date.parse(r.slot.end)];
  // that they left says they were there, when the word of their coming was lost
  const left = r.visits.some(
    (v) =>
      mine(v) &&
      v.what === "out" &&
      Date.parse(v.at) > start &&
      Date.parse(v.at) <= end + EARLY_MINUTES * MIN
  );
  if (staysOf(r, studentId).length || left) return "here";
  if (seen(r, mine, true)) return "never_let_in";
  if (seen(r, mine, false)) return "left_before";
  if (!ledBy || !staysOf(r, ledBy).length) return "not_seen";
  if (strangers(r).length || seen(r, stranger, true)) return "unknown_name";
  return "missed";
}

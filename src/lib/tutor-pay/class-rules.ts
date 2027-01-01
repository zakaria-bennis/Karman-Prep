// Whether a class is paid, and why not (founder, 2027-01-01: "One hour of class is paid like one hour of private
// tutoring"). Pure, tested. A class was held when its tutor took the attendance, whoever came, also nobody, or said it
// was held when nobody was in it: Zoom's record is kept for Private sessions only. ./classes.ts makes the pay; the admin's page and the tutor's page
// say why there is none.

/** A class can be on each student's calendar as their own booking (api/sessions/push): it makes no pay of its own. */
export const isClassBooking = (b: { cohort_id?: string | null; plan_tier: string }) =>
  !!b.cohort_id || b.plan_tier === "small_group" || b.plan_tier === "group";

/** The same, where the bookings are read: `.not("plan_tier", "in", CLASS_TIERS)`. */
export const CLASS_TIERS = "(small_group,group)";

export interface ClassFacts {
  /** The sessions row's own. */
  status: string;
  start: string;
  end: string;
  /** Somebody took its attendance, or said it was held. */
  marked: boolean;
  /** The role of whoever taught it, on its day. */
  role: string | null;
  /** On a school's staff now: the site pays them nothing (./school-staff.ts). */
  school: boolean;
  /** The rate of the class's day. Null when none was ever set. */
  rate: number | null;
  /** Classes that begin from here on are paid. Null when it could not be read: then none is. */
  from: string | null;
}

export type NoClassPay =
  | "called_off"
  | "before"
  | "unmarked"
  | "admin"
  | "not_ours"
  | "school"
  | "no_rate"
  | "unread";

/** For the admin. */
export const NO_CLASS_PAY: Record<NoClassPay, string> = {
  called_off: "Called off",
  before: "Held before class pay began",
  unmarked: "No attendance taken",
  admin: "Taught by an admin",
  not_ours: "Not taught by a Karman tutor",
  school: "On a school's staff, so the site doesn't pay them",
  no_rate: "The tutor has no rate",
  unread: "Could not be read",
};

/** "pay", why not, or null while it is not over. */
export function classPayOf(c: ClassFacts, now: number): "pay" | NoClassPay | null {
  if (Date.parse(c.end) > now) return null;
  if (c.status === "cancelled") return "called_off";
  if (!c.from) return "unread";
  if (Date.parse(c.start) < Date.parse(c.from)) return "before";
  if (c.role === "admin") return "admin";
  if (c.role !== "tutor") return "not_ours";
  if (c.school) return "school";
  if (!c.marked) return "unmarked";
  return c.rate === null ? "no_rate" : "pay";
}

/** What a class comes to: its exact planned minutes at the rate, rounded to the cent once. Private pay goes by whole
 *  quarters of an hour (lib/payouts/compute-amount.ts); a class does not. */
export function classMoney(minutes: number, rate: number): { hours: number; amount: number } {
  return {
    hours: Math.round((minutes * 100) / 60) / 100,
    amount: Math.round((minutes * Math.round(rate * 100)) / 60) / 100,
  };
}

/** A tutor's rate and role before one of their changes. */
export interface TutorChange {
  was: number | string | null;
  role_was: string | null;
  changed_at: string;
}

/** The changes after a moment, the first one first. */
const after = (changes: readonly TutorChange[], at: string) =>
  changes
    .filter((c) => Date.parse(c.changed_at) > Date.parse(at))
    .sort((a, b) => Date.parse(a.changed_at) - Date.parse(b.changed_at));

/** Someone's role at a moment. `changes` come in the order they were written. */
export function roleAt(now: string | null, changes: readonly TutorChange[], at: string) {
  const [next] = after(changes, at);
  return next ? next.role_was : now;
}

/** A tutor's rate at a moment. With none set then, the first one set after it, so a class that waited for a rate is
 *  paid once there is one. */
export function rateAt(
  now: number | string | null,
  changes: readonly TutorChange[],
  at: string
): number | null {
  const then = after(changes, at).map((c) => c.was);
  const rate = [...then, now].find((r) => r !== null);
  return rate === undefined || rate === null ? null : Number(rate);
}

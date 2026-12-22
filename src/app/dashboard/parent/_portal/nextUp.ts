// What happens next for the student, soonest first: sessions and classes, the full-length exam their plan
// has them take, and the SAT itself. Pure.
import { addDays, dayStart, daysBetween } from "@/lib/dates/calendar-days";
import type { ChildView, SessionView } from "@/lib/parent/view";

export type Upcoming =
  | { kind: "session"; key: string; on: Date; name: string; session: SessionView }
  | { kind: "exam" | "sat"; key: string; on: Date; name: string };

type Facts = Pick<ChildView, "upcoming" | "exam" | "testDate"> & {
  student: Pick<ChildView["student"], "today">;
};

/** The sessions shown, so an SAT weeks away is never pushed out by them. */
const SESSIONS = 2;

export function nextUp(child: Facts, now = new Date()): Upcoming[] {
  const today = child.student.today ? dayStart(child.student.today) : addDays(now, 0);
  const out: Upcoming[] = child.upcoming.slice(0, SESSIONS).map((s) => ({
    kind: "session",
    key: s.id,
    on: new Date(s.startsAt),
    name: `${s.kind === "1:1" ? "Session" : "Class"}${s.with ? ` with ${s.with}` : ""}`,
    session: s,
  }));
  if (child.exam)
    out.push({
      kind: "exam",
      key: "exam",
      on: dayStart(child.exam.due),
      name: `Full-length exam ${child.exam.number}`,
    });
  // gone the day after
  if (child.testDate && daysBetween(today, dayStart(child.testDate)) >= 0)
    out.push({ kind: "sat", key: "sat", on: dayStart(child.testDate), name: "SAT" });
  return out.sort((a, b) => a.on.getTime() - b.on.getTime());
}

/** "Today", "Tomorrow", "In 4 days". */
export function inDays(on: Date, now = new Date()): string {
  const n = daysBetween(now, on);
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

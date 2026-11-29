// Where each student stands on a full-length test assigned at `since`: not started, in progress (and
// for how long), or finished (and the score). Pure.
import type { RosterStudent } from "@/lib/school/roster";

export interface BoardRow {
  seatId: string;
  name: string;
  state: "waiting" | "going" | "done";
  /** ISO start of the sitting in progress, or the finish time. */
  at: string | null;
  total: number | null;
}

export function testBoard(students: readonly RosterStudent[], since: string): BoardRow[] {
  return students.map((p) => {
    const mine = p.exams.filter((e) => e.startedAt >= since);
    const done = mine.find((e) => e.completedAt);
    const going = mine.find((e) => !e.completedAt);
    if (done)
      return {
        seatId: p.seatId,
        name: p.name,
        state: "done",
        at: done.completedAt,
        total: done.total,
      };
    if (going)
      return { seatId: p.seatId, name: p.name, state: "going", at: going.startedAt, total: null };
    return { seatId: p.seatId, name: p.name, state: "waiting", at: null, total: null };
  });
}

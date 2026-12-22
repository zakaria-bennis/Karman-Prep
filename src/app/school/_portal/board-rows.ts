// Where each student stands on a full-length test assigned at `since`: not started, in progress (and
// since when), or finished. Pure. No score: the board is projected to the whole class.
import type { RosterStudent } from "@/lib/school/roster";

export interface BoardRow {
  seatId: string;
  name: string;
  state: "waiting" | "going" | "done";
  /** ISO start of the sitting in progress, or the finish time. */
  at: string | null;
}

export function testBoard(students: readonly RosterStudent[], since: string): BoardRow[] {
  return students.map((p) => {
    const mine = p.exams.filter((e) => e.startedAt >= since);
    const done = mine.find((e) => e.completedAt);
    const going = mine.find((e) => !e.completedAt);
    if (done) return { seatId: p.seatId, name: p.name, state: "done", at: done.completedAt };
    if (going) return { seatId: p.seatId, name: p.name, state: "going", at: going.startedAt };
    return { seatId: p.seatId, name: p.name, state: "waiting", at: null };
  });
}

/** Names short enough to read from the back row: the first name, with the last one's first letter
 *  where two students share it. */
export function boardNames(names: readonly string[]): string[] {
  const parts = names.map((n) => n.trim().split(/\s+/));
  return parts.map((w) =>
    w.length > 1 && parts.filter((x) => x[0] === w[0]).length > 1
      ? `${w[0]} ${[...w[w.length - 1]][0]}.`
      : w[0]
  );
}

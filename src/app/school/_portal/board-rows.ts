// Where each student stands on a full-length test assigned at `since`: not started, in progress (and
// since when), or finished. Pure. No score: the board is projected to the whole class.
import type { RosterStudent } from "@/lib/school/roster";

/** As roster.ts names a student who has not given one (it is server only; this is not). */
const NO_NAME = "New student";
const DAY = 86_400_000;

export interface BoardRow {
  seatId: string;
  name: string;
  state: "waiting" | "going" | "done";
  /** ISO start of the sitting in progress, or the finish time. */
  at: string | null;
}

export function testBoard(students: readonly RosterStudent[], since: string): BoardRow[] {
  return students.map((p) => {
    // finished after it was assigned, whenever it was begun: what makes the homework done (completionFor)
    const done = p.exams.find((e) => e.completedAt && e.completedAt >= since);
    // one left open long before is not this work: an exam is over by its clock within hours
    const going = p.exams.find(
      (e) => !e.completedAt && Date.parse(e.startedAt) >= Date.parse(since) - DAY
    );
    if (done) return { seatId: p.seatId, name: p.name, state: "done", at: done.completedAt };
    if (going) return { seatId: p.seatId, name: p.name, state: "going", at: going.startedAt };
    return { seatId: p.seatId, name: p.name, state: "waiting", at: null };
  });
}

/** Names short enough to read from the back row: the first name, with as much of the last one as it takes
 *  to tell two students apart ("Kevin Pa.", "Kevin Pr."). A student without a name keeps the whole of
 *  "New student", and two with the very same name keep their number (roster.ts). */
export function boardNames(names: readonly string[]): string[] {
  const all = names.map((n) => {
    const whole = n.trim();
    const [first, ...rest] = whole.split(/\s+/);
    return whole.startsWith(NO_NAME)
      ? { whole, first: whole, last: [] as string[] }
      : { whole, first, last: [...(rest.filter((w) => !/^\d+$/.test(w)).at(-1) ?? "")] };
  });
  const cut = (x: (typeof all)[number], k: number) =>
    x.last.length > k
      ? `${x.first} ${[...x.last].slice(0, k).join("")}.`
      : [x.first, ...(x.last.length ? [[...x.last].join("")] : [])].join(" ");
  // "Li" and "Li." are the same to a reader
  const bare = (name: string) => name.replace(/\.$/, "");
  return all.map((x, i) => {
    const same = all.filter((y, j) => j !== i && y.first === x.first);
    if (!same.length) return x.first;
    for (let k = 1; k <= Math.max(1, x.last.length); k += 1)
      if (same.every((y) => bare(cut(y, k)) !== bare(cut(x, k)))) return cut(x, k);
    return x.whole;
  });
}

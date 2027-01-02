import type { ClassView } from "@/lib/school/roster";

/** Homework past its day stays on Today for a week while someone still owes it. */
const LATE_DAYS = 7;

/** What Today lists on the day `today`: the homework due soonest first, then what is up to a week late, newest first.
 *  Today shows only the first few, so late work never hides what is due next. */
export function outNow(views: readonly ClassView[], today: string) {
  const lateFrom = new Date(Date.parse(`${today}T12:00:00Z`) - LATE_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const all = views.flatMap((v) => v.assignments.map((a) => ({ a, v })));
  const due = all.filter(({ a }) => a.due_on >= today);
  const late = all.filter(({ a }) => a.due_on < today && a.due_on >= lateFrom && a.done < a.of);
  return [
    ...due.sort((x, y) => x.a.due_on.localeCompare(y.a.due_on)),
    ...late.sort((x, y) => y.a.due_on.localeCompare(x.a.due_on)),
  ];
}

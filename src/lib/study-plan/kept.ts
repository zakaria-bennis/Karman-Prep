// What a Cohort student did on their own study plan, once the class's homework has taken over
// (student/class-work.ts): nothing done is lost. Pure.
import { addDayKey } from "@/lib/dates/calendar-days";
import type { BegunMap } from "@/lib/portal/begun";
import type { RealWork } from "@/lib/portal/homework";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import type { PlanTask, StoredDay } from "./engine";
import { marked, taskDone, workOfTask, type PlanRun } from "./work";

/** A piece begun and left is offered for a week, as missed homework is. */
const BEGUN_DAYS = 7;

/** Every piece finished, on its day, and on today what they had begun of the plan's last list. The rest of that
 *  list goes. */
export function keptPieces(
  days: readonly StoredDay[],
  runs: readonly PlanRun[],
  begun: BegunMap,
  today: string
): RealWork[] {
  const all = days
    .filter((d) => d.day <= today)
    .map((d) => ({
      ...d,
      tasks: d.tasks.map((t) => ({ ...t, skillId: currentSkillId(t.skillId) })),
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
  const piece = (t: PlanTask, day: string) => workOfTask(t, day, today, false);
  const done = marked(all, runs).flatMap((d) =>
    d.tasks.filter((t) => t.done).map((t) => piece(t, d.day))
  );
  const last = all.at(-1);
  if (!last || last.day < addDayKey(today, -BEGUN_DAYS)) return done;
  const left = last.tasks.filter((t) => !taskDone(t, runs, last.day));
  return [
    ...done,
    ...left.flatMap((t) => {
      // begun before the class took over and finished since
      if (taskDone(t, runs))
        return [piece({ ...t, done: true }, finishedOn(t, runs, last.day, today))];
      return begun[`${t.type}:${skill72(t.skillId)?.id ?? "log"}`] ? [piece(t, today)] : [];
    }),
  ];
}

/** The first day after `from` by whose end the task was done. */
function finishedOn(task: PlanTask, runs: readonly PlanRun[], from: string, today: string) {
  let day = from;
  while (day < today && !taskDone(task, runs, day)) day = addDayKey(day, 1);
  return day;
}

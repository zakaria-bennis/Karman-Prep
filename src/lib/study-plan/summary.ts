/*
 * What a day of work amounts to, said the same way everywhere it is told: about how long each piece
 * takes, and how much of the week so far is done. The student's email, the parent portal and the
 * parent's email all read it here. Pure.
 */
import { dayStart } from "@/lib/dates/calendar-days";
import type { RealWork } from "@/lib/portal/homework";

/** About how long each takes at a steady pace, reading the explanations. */
const MINUTES = { lesson: 10, set: 15, trial: 10, review: 10, cards: 5 } as const;
export const DAILY_MINUTES = 15;
export const CHALLENGE_MINUTES = 5;
export const EXAM_MINUTES = 145;
/** A minute and a half a question, for work a tutor or a teacher set. */
const A_QUESTION = 1.5;

/** About how long one piece of work takes. */
export const minutesOf = (w: Pick<RealWork, "task" | "much">): number =>
  w.task ? MINUTES[w.task.type] : Math.round((parseInt(w.much, 10) || 10) * A_QUESTION);

/** To the nearest five, and never none. */
export const about = (minutes: number) => Math.max(5, Math.round(minutes / 5) * 5);

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "35 minutes", "1 hour", "2 hours 25 minutes". */
export function howLong(minutes: number): string {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h && plural(h, "hour"), m && plural(m, "minute")].filter(Boolean).join(" ");
}

/** The work given from Sunday to today, and how much of it is done. A task carried from day to day is one
 *  task; one that waits behind the free trial was never given. */
export function weekSoFar(work: readonly RealWork[], today: string) {
  const sunday = -dayStart(today).getDay();
  const tasks = new Map<string, boolean>();
  for (const w of work) {
    if (w.task?.locked || w.from < sunday || w.from > 0) continue;
    const id = w.task?.id ?? w.id;
    tasks.set(id, tasks.get(id) || w.state === "done");
  }
  return { done: [...tasks.values()].filter(Boolean).length, given: tasks.size };
}

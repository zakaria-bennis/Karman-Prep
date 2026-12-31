/*
 * A school student's own plan beside their class's homework (founder, 2026-12-30: "School students get the
 * daily plan, with class homework on top"). The homework comes first in the day, and the plan's tasks shrink
 * by the minutes it takes, so nobody is given double work. The Daily 10 and the Challenge stay. Pure.
 */
import { skill72 } from "@/lib/skills/ids72";
import type { StudentHomeworkItem } from "@/lib/student/homework-model";
import { dayKey } from "@/lib/student/streak";
import { between } from "@/lib/portal/progress";
import type { PlanTask } from "./engine";
import { EXAM_MINUTES, questionMinutes, taskMinutes } from "./minutes";

/** The minutes a day's new tasks take, for each one the student's hours give (studyChoice's `size`): the
 *  longest of a lesson, a set and a review. */
const TASK_MINUTES = 15;
/** Missed homework is on the list for a week (portal/homework.ts). */
const MISSED_DAYS = 7;
/** More questions than this is a full-length exam. */
const EXAM_QUESTIONS = 60;

type Item = Pick<
  StudentHomeworkItem,
  "source" | "state" | "dueOn" | "completedAt" | "size" | "classWork"
>;

const isExam = (i: Item) => (i.size?.questions ?? 0) > EXAM_QUESTIONS;
const minutesOf = (i: Item) =>
  isExam(i)
    ? EXAM_MINUTES
    : questionMinutes(i.size?.questions ?? 0, skill72(i.classWork?.skillId ?? "")?.section);

/** The minutes the class's homework takes on a day. Today that is all of it that is on the list or was done
 *  today; on a day to come, what is due then. A full-length exam counts on the day it is due, or done. */
export const classMinutes =
  (items: readonly Item[], today: string, zone?: string) =>
  (day: string): number =>
    items
      .filter((i) => {
        if (i.source !== "school") return false;
        const doneOn = i.state === "done" && i.completedAt ? dayKey(i.completedAt, zone) : null;
        if (i.state === "done") return doneOn === day;
        if (day !== today || isExam(i)) return i.dueOn === day;
        return !i.dueOn || between(today, i.dueOn) >= -MISSED_DAYS;
      })
      .reduce((all, i) => all + minutesOf(i), 0);

/** The day's tasks that fit beside `taken` minutes of homework, in their own order: what is done stays, and
 *  the last to come are the first to go. A day without homework is as it was. */
export function fitBeside<T extends PlanTask>(
  tasks: readonly T[],
  size: number,
  taken: number
): T[] {
  if (taken <= 0) return [...tasks];
  const done = tasks.filter((t) => t.done).reduce((all, t) => all + taskMinutes(t), 0);
  let left = size * TASK_MINUTES - taken - done;
  return tasks.filter((t) => {
    if (t.done) return true;
    const minutes = taskMinutes(t);
    if (minutes > left) return false;
    left -= minutes;
    return true;
  });
}

/** Whether the class has a full-length exam still to take: it is the student's next one, so the plan names
 *  no other. */
export const classExamWaits = (items: readonly Item[], today: string): boolean =>
  items.some(
    (i) =>
      i.source === "school" &&
      i.state === "open" &&
      isExam(i) &&
      (!i.dueOn || between(today, i.dueOn) >= -MISSED_DAYS)
  );

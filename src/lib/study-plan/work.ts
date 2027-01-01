// The study plan in the shape the Homework screen draws (homeworkData.ts). Pure, so it is tested.
import { skill72 } from "@/lib/skills/ids72";
import { addDayKey } from "@/lib/dates/calendar-days";
import { BACK_PACK, deckPack } from "@/lib/vocabulary/packs";
import { homeworkScope } from "@/lib/play/mistake-homework";
import { trialName, trialScopeOf } from "@/lib/play/trial-name";
import type { BegunMap } from "@/lib/portal/begun";
import { between } from "@/lib/portal/progress";
import type { RealWork } from "@/lib/portal/homework";
import {
  ALL_MISTAKES,
  buildDay,
  skillsOfTask,
  sundayOf,
  weekFocus,
  type Focus,
  type PlanTask,
  type StoredDay,
  type Student,
} from "./engine";

/** A finished run, as far as the plan needs it. */
export interface PlanRun {
  day: string;
  mode: string | null;
  skillId: string | null;
  /** The review of every mistake, not of a few that were picked or one exam's. */
  whole?: boolean;
  /** A skill set that raised its skill's level. */
  rose: boolean;
  /** A time trial: its skills, its pace, and whether it was passed. */
  trial?: { skills: readonly string[]; multiplier: number; held: boolean };
  /** A time trial with fewer than half its questions answered: it checks nothing off (founder, 2026-12-29). */
  blank?: boolean;
  /** The level check: how each skill it asked went. */
  tested: readonly { id: string; right: number; total: number }[];
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** A task is done when its lesson was opened, its pack of cards gone through, or a run of its kind on its skill finished since.
 *  "Mistakes to fix" is done by the whole review, never by one mistake fixed (founder, 2026-12-28). */
export const taskDone = (task: PlanTask, runs: readonly PlanRun[], until = "9999-12-31") =>
  task.done === true ||
  (task.type !== "lesson" &&
    task.type !== "cards" &&
    runs.some(
      (r) =>
        r.mode === task.type &&
        !r.blank &&
        (task.skillId !== ALL_MISTAKES || r.whole === true) &&
        same(r.trial?.skills ?? [r.skillId ?? ALL_MISTAKES], skillsOfTask(task)) &&
        r.day >= task.since &&
        r.day <= until
    ));

export const marked = (days: readonly StoredDay[], runs: readonly PlanRun[]): StoredDay[] =>
  days.map((d) => ({
    day: d.day,
    // a day shows what was done by its own end; work finished later is done on the day it was carried to
    tasks: d.tasks.map((t) => ({ ...t, done: taskDone(t, runs, d.day) })),
  }));

/** What the work is, and nothing more (founder, 2026-12-22). */
const MUCH = {
  lesson: "Lesson",
  set: "8 questions",
  trial: "Time trial",
  review: "Review",
  // no number: cards that are back can join a pack
  cards: "Flashcards",
} as const;
const SORT = {
  lesson: "lesson",
  set: "skill",
  trial: "trial",
  review: "review",
  cards: "cards",
} as const;

export function workOfTask(
  task: PlanTask,
  day: string,
  today: string,
  /** The task waits behind the trial (Free, after its first days). */
  locked: boolean
): RealWork {
  const skill = skill72(task.skillId);
  const pack = task.type === "cards" ? deckPack(task.skillId) : undefined;
  const from = between(today, day);
  return {
    id: `${day}:${task.id}`,
    kind: task.skillId === ALL_MISTAKES ? "mixed" : skill?.section === "Math" ? "math" : "rw",
    sort: SORT[task.type],
    name:
      pack?.label ??
      (task.skillId === BACK_PACK ? "Cards to see again" : undefined) ??
      (task.type === "trial"
        ? trialName(trialScopeOf(skillsOfTask(task)))
        : (skill?.name ?? "Mistakes to fix")),
    much: MUCH[task.type],
    // unfinished work was carried to the next day, so a past day never calls it missing
    state: task.done ? "done" : from < 0 ? "closed" : "todo",
    from,
    href: null,
    task: {
      type: task.type,
      skillId: task.skillId,
      ...(task.aim ? { aim: task.aim } : {}),
      ...(task.skills ? { skills: task.skills } : {}),
      id: task.id,
      // the flashcards and the lessons are open to every plan in the Library, so the plan never locks them
      locked: locked && !task.done && task.type !== "cards" && task.type !== "lesson",
    },
  };
}

/** Today's half done sets and reviews that can still be finished when the plan's questions have run out: neither the
 *  free trial nor the 50 questions hold them (assembler/begun-run.ts). */
export const withBegun = (work: readonly RealWork[], begun: BegunMap): RealWork[] =>
  work.map((w) => {
    const { task, mistakes } = w;
    // a tutor's mistake set, whichever day it is due
    if (mistakes)
      return begun[homeworkScope(mistakes.id)]?.finishes
        ? { ...w, mistakes: { ...mistakes, finishes: true as const } }
        : w;
    if (w.from !== 0 || (task?.type !== "set" && task?.type !== "review")) return w;
    // begun, it is never locked here while the Library goes on with it
    const half = begun[`${task.type}:${skill72(task.skillId)?.id ?? "log"}`];
    return half
      ? { ...w, task: { ...task, locked: false, ...(half.finishes ? { finishes: true } : {}) } }
      : w;
  });

/** The days still to come, through next week's Saturday, as they stand if each day gets done. They are
 *  rebuilt every day, so they are a forecast and never saved. */
export function forecast(input: {
  today: string;
  days: readonly StoredDay[];
  student: Student;
  focus: Focus | null;
  count: number;
}): StoredDay[] {
  const { today } = input;
  // what is back on a day to come depends on the cards answered until then
  const student = { ...input.student, cardsBack: 0 };
  const done = (d: StoredDay) => ({ ...d, tasks: d.tasks.map((t) => ({ ...t, done: true })) });
  const history = input.days.map((d) => (d.day === today ? done(d) : d));
  const out: StoredDay[] = [];
  let focus = input.focus;
  for (let i = 1; i <= input.count; i++) {
    const day = addDayKey(today, i);
    if (student.satDate && day > student.satDate && student.satDate >= today) break;
    focus = focusOn(day, student, history, focus);
    const next = { day, tasks: buildDay({ day, student, history, focus }) };
    out.push(next);
    history.push(done(next));
  }
  return out;
}

/** The focus skills on a day: the week's, picked anew from Sunday; none while the level check's own first
 *  week runs. */
export function focusOn(
  day: string,
  student: Student,
  history: readonly StoredDay[],
  kept: Focus | null
): Focus | null {
  if (student.opening?.some((o) => o.day === day)) return null;
  return kept?.week === sundayOf(day) ? kept : weekFocus(day, student, history);
}

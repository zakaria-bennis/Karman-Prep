// The study plan in the shape the Homework screen draws (homeworkData.ts). Pure, so it is tested.
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import { addDayKey } from "@/lib/dates/calendar-days";
import { between } from "@/lib/portal/progress";
import type { RealWork } from "@/lib/portal/homework";
import { buildDay, type PlanTask, type SkillState, type StoredDay } from "./engine";

/** A finished run, as far as the plan needs it. */
export interface PlanRun {
  day: string;
  mode: string | null;
  skillId: string | null;
  answers: readonly { skill: string; ok: boolean }[];
  tested: readonly { id: string; right: number; total: number }[];
}

const RECENT = 8;
const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));

/** Each skill's level with its last eight answers or so, the newest runs first. */
export function skillStates(
  levels: Readonly<Record<string, number>>,
  runs: readonly PlanRun[]
): Record<string, SkillState> {
  const out: Record<string, SkillState> = Object.fromEntries(
    SKILLS72.map((s) => [s.id, { level: levels[s.name] ?? 0, right: 0, total: 0 }])
  );
  const add = (id: string | undefined, right: number, total: number) => {
    const s = id ? out[id] : undefined;
    if (!s || s.total! >= RECENT) return;
    s.right! += right;
    s.total! += total;
  };
  for (const run of [...runs].sort((a, b) => b.day.localeCompare(a.day))) {
    for (const t of run.tested) add(t.id, t.right, t.total);
    for (const a of run.answers) add(ID_OF.get(a.skill), a.ok ? 1 : 0, 1);
  }
  return out;
}

/** A task is done when its lesson was opened, or a run of its kind on its skill finished since. */
export const taskDone = (task: PlanTask, runs: readonly PlanRun[], until = "9999-12-31") =>
  task.done === true ||
  (task.type !== "lesson" &&
    runs.some(
      (r) =>
        r.mode === task.type && r.skillId === task.skillId && r.day >= task.since && r.day <= until
    ));

export const marked = (days: readonly StoredDay[], runs: readonly PlanRun[]): StoredDay[] =>
  days.map((d) => ({
    day: d.day,
    // a day shows what was done by its own end; work finished later is done on the day it was carried to
    tasks: d.tasks.map((t) => ({ ...t, done: taskDone(t, runs, d.day) })),
  }));

const MUCH = {
  lesson: "Lesson",
  set: "8 questions",
  trial: "Against the clock",
  endless: "Until 3 misses",
} as const;
const SORT = { lesson: "lesson", set: "skill", trial: "trial", endless: "endless" } as const;

export function workOfTask(
  task: PlanTask,
  day: string,
  today: string,
  /** The task waits behind the trial (Free, after its first days). */
  locked: boolean
): RealWork {
  const skill = skill72(task.skillId);
  const from = between(today, day);
  return {
    id: `${day}:${task.id}`,
    kind: skill?.section === "Math" ? "math" : "rw",
    sort: SORT[task.type],
    name: skill?.name ?? "Practice",
    much: `${MUCH[task.type]}. ${task.why}.`,
    // unfinished work was carried to the next day, so a past day never calls it missing
    state: task.done ? "done" : from < 0 ? "closed" : "todo",
    from,
    href: null,
    task: { type: task.type, skillId: task.skillId, id: task.id, locked: locked && !task.done },
  };
}

/** The days still to come, through next week's Saturday, as they stand if each day gets done. They are
 *  rebuilt every day, so they are a forecast and never saved. */
export function forecast(input: {
  today: string;
  days: readonly StoredDay[];
  skills: Readonly<Record<string, SkillState>>;
  satDate: string | null;
  count: number;
}): StoredDay[] {
  const done = (d: StoredDay) => ({ ...d, tasks: d.tasks.map((t) => ({ ...t, done: true })) });
  const history = input.days.map((d) => (d.day === input.today ? done(d) : d));
  const out: StoredDay[] = [];
  for (let i = 1; i <= input.count; i++) {
    const day = addDayKey(input.today, i);
    if (input.satDate && day > input.satDate && input.satDate >= input.today) break;
    const next = {
      day,
      tasks: buildDay({ day, history, skills: input.skills, satDate: input.satDate }),
    };
    out.push(next);
    history.push(done(next));
  }
  return out;
}

/*
 * One day of the student's work as a parent sees it: what was given, what is done, what is late, and the
 * week up to that day. Read from the same PortalData the student's Today page is drawn from, so a parent
 * and their child always see the same list. The portal's Home and Day pages and the evening email all read
 * it here. Names and counts only: never why a task was given, a question or an answer. Pure.
 */
import type { PortalData } from "@/lib/portal/data";
import type { RealWork } from "@/lib/portal/homework";
import { readStudyChoice } from "@/lib/portal/study-choice";
import type { Mended } from "@/lib/exams/held";
import { between } from "@/lib/portal/progress";
import { dayStart } from "@/lib/dates/calendar-days";
import { studyChoice } from "@/lib/study-plan/student";
import { about, minutesOf, weekSoFar } from "@/lib/study-plan/summary";
import { CHALLENGE_MINUTES, DAILY_MINUTES, EXAM_MINUTES } from "@/lib/study-plan/minutes";

export interface DayTask {
  id: string;
  name: string;
  /** "8 questions", "Lesson". */
  much: string;
  kind: RealWork["kind"];
  sort: RealWork["sort"] | "daily" | "challenge" | "exam";
  state: "done" | "todo" | "late";
}

export interface DayView {
  /** Done first, then what is waiting, then what is late. */
  tasks: DayTask[];
  /** Of the day's own work; late work is in neither count. */
  done: number;
  of: number;
  /** About how long what is waiting takes, to the nearest five; 0 when nothing is. */
  minutesLeft: number;
  /** A day off in the student's own study plan. */
  rest: boolean;
  /** The work given from Sunday to this day, how much of it is done and how much is late. */
  week: { done: number; given: number; late: number };
  /** The work could not be read: said, never shown as "nothing today". */
  failed: boolean;
}

type Read = Pick<PortalData, "homework" | "today" | "prefs"> & {
  student: Pick<PortalData["student"], "log">;
};

const ORDER = { done: 0, todo: 1, late: 2 } as const;

/** `day` as it stands now. `today` is the Central day the student's own page counts from; a day ahead of
 *  it (a parent east of Central, past midnight) reads as today. */
export function dayView(data: Read, today: string, day: string = today): DayView {
  const hw = data.homework;
  const from = Math.min(0, between(today, day));
  const log = data.student.log ?? [];
  const then = from < 0 ? log[log.length - 1 + from] : undefined;
  const dailyDone = from < 0 ? !!then?.daily10 : data.today.dailyDone;
  const challengeDone = from < 0 ? !!then?.challenge : data.today.challengeDone;
  // every piece counted from this day, less what waits behind the free trial: that was never given
  const work = (hw?.work ?? [])
    .filter((w) => !w.task?.locked)
    .map((w) => ({ ...w, from: w.from - from }));
  const on = from < 0 ? day : today;
  const examToday = !!hw?.plan?.examDue && hw.plan.examDue === on;

  const tasks: DayTask[] = [];
  let left = 0;
  const add = (task: Omit<DayTask, "state">, state: DayTask["state"], minutes: number) => {
    tasks.push({ ...task, state });
    if (state === "todo") left += minutes;
  };
  const mixed = "mixed" as const;
  if (examToday)
    add(
      { id: "exam", name: "Full-length exam", much: "", kind: mixed, sort: "exam" },
      "todo",
      EXAM_MINUTES
    );
  add(
    { id: "challenge", name: "Challenge", much: "2 questions", kind: mixed, sort: "challenge" },
    challengeDone ? "done" : "todo",
    CHALLENGE_MINUTES
  );
  add(
    { id: "daily", name: "Daily 10", much: "10 questions", kind: mixed, sort: "daily" },
    dailyDone ? "done" : "todo",
    DAILY_MINUTES
  );
  for (const { id, name, much, kind, sort, ...w } of work) {
    const late = w.from < 0 && w.state === "missing";
    if (w.from !== 0 && !late) continue;
    add(
      { id, name, much, kind, sort },
      late ? "late" : w.state === "done" ? "done" : "todo",
      minutesOf({ ...w, much })
    );
  }
  const own = tasks.filter((t) => t.state !== "late");
  const { studyDays } = studyChoice(readStudyChoice(data.prefs));
  return {
    tasks: tasks.sort((a, b) => ORDER[a.state] - ORDER[b.state]),
    done: own.filter((t) => t.state === "done").length,
    of: own.length,
    minutesLeft: left ? about(left) : 0,
    // a class or a tutor sets the days, so only a plan of their own has a day off
    rest: !!hw?.plan && !examToday && !studyDays.includes(dayStart(on).getDay()),
    week: weekSoFar(work, on),
    failed: !!hw?.failed,
  };
}

/** The day's tasks with what a tutor or a teacher set and was finished that day, though due on another. */
export function withEarly(
  tasks: readonly DayTask[],
  early: readonly { title: string; dueOn: string }[]
): DayTask[] {
  const listed = new Set(tasks.map((t) => t.name));
  return [
    ...early
      .filter((h) => !listed.has(h.title))
      .map(
        (h): DayTask => ({
          id: `early ${h.title} ${h.dueOn}`,
          name: h.title,
          much: "",
          kind: "mixed",
          sort: "skill",
          state: "done",
        })
      ),
    ...tasks,
  ];
}

/** The full-length exam finished on `day`, if one was: its score, the one before it, and whether it is
 *  their best. A day with two gives the last. */
export function examOn(
  student: Pick<PortalData["student"], "exams" | "days">,
  today: string,
  day: string
): { score: number; before: number | null; best: boolean; mended?: Mended } | null {
  const at = student.days + between(today, day);
  const sorted = [...student.exams].sort((a, b) => a.day - b.day);
  const i = sorted.findLastIndex((e) => e.day === at);
  if (i < 0) return null;
  const earlier = sorted.slice(0, i).map((e) => e.score);
  const { score, mended } = sorted[i];
  const best = earlier.every((s) => score > s);
  return { score, before: earlier.at(-1) ?? null, best, mended };
}

/** The one sentence about an old mistake: the skill and the count, never what the mistake was. */
export const mendedLine = (name: string, { name: skill, total }: Mended) =>
  `${total} of ${total} right on ${skill}, where ${name} used to make a mistake.`;

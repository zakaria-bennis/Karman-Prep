// The student as the plan's engine needs them, from what the portal already holds. Pure, so it is tested.
import { SKILLS72 } from "@/lib/skills/ids72";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import type { StudyChoice } from "@/lib/portal/study-choice";
import type { OpeningDay, Student } from "./engine";
import { buildPlan, dateOf, defaultStudyDays, weeklyMinutes } from "./level-check-plan";
import { exactCost, reinforceOfToday } from "@/lib/exams/reinforce";
import type { ExamResult } from "@/lib/exams/result";
import { TRIAL_FLOOR } from "@/lib/student/time-trial";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { profileOf } from "@/lib/student-profile/profile";
import { gainsByClass, type Classes } from "./classes";
import { isStrong, notKnown, skillsNow } from "./read";
import { openNotes, type StudentNote } from "@/lib/student-memory/notes";
import type { PlanRun } from "./work";

/** A score the portal knows: a level check's prediction or a full-length exam's. */
export interface PlanScore {
  at: string;
  total: number;
  rw?: number;
  math?: number;
}
export interface PlanExam {
  completed_at: string;
  form: number;
  total: number | null;
  /** Points each skill's misses cost (ExamResult.reinforce). */
  reinforce: readonly { skillId: string; points: number }[];
}

/** The finished exams as the plan reads them; one not yet scored has no total. */
export const planExams = (
  sittings: readonly { completed_at: string; form: number; result: ExamResult | null }[]
): PlanExam[] =>
  sittings.map(({ completed_at, form, result }) => ({
    completed_at,
    form,
    total:
      result?.reading?.score != null && result?.math?.score != null
        ? result.reading.score + result.math.score
        : null,
    reinforce: reinforceOfToday(result?.reinforce ?? []).map((s) => ({
      skillId: s.skillId,
      points: exactCost(s),
    })),
  }));

/** Minutes one task takes, and the most a day gets: the same as the result page's plan. */
const TASK_MINUTES = 30;
const OPENING_DAYS = 7;
/** Two exams this close are the same score. */
const FLAT = 20;

export function studyChoice(choice: StudyChoice | null) {
  const hours = choice?.hours ?? null;
  const studyDays = choice?.days ?? defaultStudyDays(hours);
  const minutes = weeklyMinutes(hours) / studyDays.length;
  return {
    hours,
    studyDays,
    size: Math.max(1, Math.min(3, Math.floor(minutes / TASK_MINUTES))),
    /** The full-length exam's weekday: Saturday, or their last study day. */
    examDay: studyDays.includes(6) ? 6 : Math.max(...studyDays),
  };
}

/** The first seven days as the level check's result page laid them out, and the day of the check itself,
 *  which has nothing more on it. Empty without a level check. */
export function openingOf(input: {
  runs: readonly PlanRun[];
  satDate: string | null;
  choice: StudyChoice | null;
  classes?: Classes | null;
}): OpeningDay[] {
  const check = input.runs
    .filter((r) => r.tested.length > 0)
    .sort((a, b) => a.day.localeCompare(b.day))
    .at(-1);
  if (!check) return [];
  const { hours, studyDays } = studyChoice(input.choice);
  const plan = buildPlan({
    known: check.tested,
    today: dateOf(check.day),
    satDate: input.satDate,
    hours,
    studyDays,
    classes: input.classes,
  });
  const how = new Map(
    check.tested.map((t) => [t.id, t.right < t.total ? ("missed" as const) : ("right" as const)])
  );
  return [
    { day: check.day, kind: "rest", skills: [] },
    ...plan.weeks
      .flatMap((w) => w.days)
      .slice(0, OPENING_DAYS)
      .map((d) => ({
        day: d.day,
        kind: d.kind,
        skills: d.skills.map((s) => ({ id: s.id, was: how.get(s.id) ?? ("untested" as const) })),
      })),
  ];
}

export function studentOf(input: {
  today: string;
  /** The skills' levels by name. */
  levels: Readonly<Record<string, number>>;
  answers: readonly PlanAnswer[];
  toReview: readonly string[];
  runs: readonly PlanRun[];
  scores: readonly PlanScore[];
  exams: readonly PlanExam[];
  goal: number | null;
  satDate: string | null;
  choice: StudyChoice | null;
  packs: readonly string[];
  /** Their math and English classes, from sign-up. */
  classes?: Classes | null;
  /** What Karman remembers of how they think (src/lib/student-memory). */
  notes?: readonly StudentNote[];
}): Student {
  const exams = [...input.exams].sort((a, b) => a.completed_at.localeCompare(b.completed_at));
  const [before, last] = [exams.at(-2), exams.at(-1)];
  const since = addDayKey(input.today, -45);
  const profile = profileOf(input.answers);
  const skills = skillsNow({
    profile,
    levels: Object.fromEntries(SKILLS72.map((s) => [s.id, input.levels[s.name] ?? 0])),
    answers: input.answers,
    sets: input.runs.flatMap((r) =>
      r.mode === "set" && r.skillId ? [{ skillId: r.skillId, day: r.day, rose: r.rose }] : []
    ),
    fastest: new Set(
      input.runs.flatMap((r) =>
        r.trial?.held && r.trial.multiplier <= TRIAL_FLOOR ? r.trial.skills : []
      )
    ),
    cost:
      last && last.completed_at >= since
        ? Object.fromEntries(last.reinforce.map((r) => [r.skillId, r.points]))
        : undefined,
    noted: openNotes(input.notes ?? [], input.answers, input.today),
  });
  const score = [...input.scores].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  const strong = (section?: number) => isStrong(section ?? null, score?.total ?? null, input.goal);
  const flat = before?.total != null && last?.total != null && last.total - before.total < FLAT;
  const slow = Object.values(skills).filter((s) => s.reading === "slow").length;
  const gaps = Object.values(skills).filter((s) => notKnown(s.reading)).length;
  const clock = profile.habits.includes("runs-out") || profile.habits.includes("timed-gap");
  const { size, studyDays } = studyChoice(input.choice);
  return {
    skills: gainsByClass(skills, input.classes),
    classes: input.classes,
    satDate: input.satDate,
    size,
    studyDays,
    strong: { "Reading and Writing": strong(score?.rw), Math: strong(score?.math) },
    tilt: flat ? (slow > gaps ? "trials" : "lessons") : clock ? "trials" : null,
    clock,
    opening: openingOf(input),
    toReview: input.toReview,
    packs: input.packs,
  };
}

/** The day the opening week's full-length exam is on, while it is still ahead and not taken. */
export function openingExam(
  opening: readonly OpeningDay[],
  today: string,
  taken: readonly string[]
): string | null {
  const exam = opening.find((d) => d.kind === "exam")?.day;
  return exam && exam >= today && !taken.some((t) => t >= opening[0].day) ? exam : null;
}

/** Which week of the plan today is in, from 1; weeks begin on Sunday. */
export const weekOf = (startedOn: string, today: string) =>
  Math.floor(
    (dayStart(today).getTime() -
      dayStart(startedOn).getTime() +
      dayStart(startedOn).getDay() * 86_400_000 +
      // a day the clocks change is an hour short or long
      3_600_000) /
      (7 * 86_400_000)
  ) + 1;

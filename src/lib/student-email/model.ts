/*
 * What the student's daily email says (founder, 2026-12-22): today's tasks by name, about how long they
 * take, the week so far, one recent real win and the days until the SAT. Read from the same PortalData
 * their Today page is drawn from, so the two always agree. Pure, so it is tested.
 */
import type { PortalData } from "@/lib/portal/data";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { studyChoice } from "@/lib/study-plan/student";
import { about, minutesOf, weekSoFar } from "@/lib/study-plan/summary";
import { CHALLENGE_MINUTES, DAILY_MINUTES, EXAM_MINUTES } from "@/lib/study-plan/minutes";
import { addDayKey, dayStart } from "@/lib/dates/calendar-days";
import { between } from "@/lib/portal/progress";
import { raised, raisedLately, type MoveRun } from "@/lib/skills/moves";

export interface EmailTask {
  name: string;
  /** "8 questions", "Lesson". */
  much: string;
}
export interface StudentEmail {
  firstName: string | null;
  tasks: EmailTask[];
  /** All of them together, to the nearest five. */
  minutes: number;
  /** This week's tasks, Sunday to today. */
  week: { done: number; given: number };
  win: string | null;
  /** Days until their SAT, when they gave a date. */
  daysLeft: number | null;
}
export type NoEmail = "plan" | "rest-day" | "nothing-left" | "sat" | "unread";

/** The plan gives nothing in the last two days before the SAT (study-plan/engine.ts). */
const QUIET_DAYS = 2;
/** How recent a win is still news. */
const WIN_DAYS = 3;

/** One true thing worth saying, the biggest first; null when there is none. `runs` are the finished
 *  quizzes that moved a level: the day log's own count is an estimate, so it is never praised. */
export function recentWin(
  data: Pick<PortalData, "student" | "streak" | "skills">,
  runs: readonly MoveRun[],
  today: string
): string | null {
  const { exams, days } = data.student;
  const sorted = [...exams].sort((a, b) => a.day - b.day);
  const last = sorted.at(-1);
  const before = sorted.slice(0, -1);
  if (last && before.length && days - last.day <= WIN_DAYS) {
    const best = Math.max(...before.map((e) => e.score));
    if (last.score > best) return `${last.score} on your last exam, your best score yet.`;
  }
  const up = raisedLately(
    raised(runs, (name) => data.skills[name]?.level),
    today,
    WIN_DAYS
  );
  if (up.length === 1) return `You brought ${up[0].name} up to Proficient.`;
  if (up.length > 1)
    return `You brought ${up.length} skills up to Proficient in the last few days.`;
  if (data.streak >= 3) return `You've done the Challenge ${data.streak} days in a row.`;
  return null;
}

export function studentEmail(
  data: PortalData,
  today: string,
  runs: readonly MoveRun[] = []
): StudentEmail | NoEmail {
  const plan = data.homework?.plan;
  if (!data.homework || !plan || (data.planId !== "pro" && data.planId !== "free")) return "plan";
  // an email built on half a list would be wrong
  if (data.homework.failed || data.unread?.length) return "unread";
  const daysLeft = data.testDate ? between(today, data.testDate) : null;
  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= QUIET_DAYS) return "sat";
  const examToday = plan.examDue === today;
  const { studyDays } = studyChoice(readStudyChoice(data.prefs));
  if (!examToday && !studyDays.includes(dayStart(today).getDay())) return "rest-day";

  const tasks: EmailTask[] = [];
  let minutes = 0;
  const add = (task: EmailTask, takes: number) => {
    tasks.push(task);
    minutes += takes;
  };
  if (examToday) add({ name: "Full-length exam", much: "2 hours 14 minutes" }, EXAM_MINUTES);
  if (!data.today.dailyDone) add({ name: "Daily 10", much: "10 questions" }, DAILY_MINUTES);
  if (!data.today.challengeDone) add({ name: "Challenge", much: "2 questions" }, CHALLENGE_MINUTES);
  for (const w of data.homework.work)
    if (w.from === 0 && w.state === "todo" && w.task && !w.task.locked)
      add({ name: w.name, much: w.much }, minutesOf(w));
  if (!tasks.length) return "nothing-left";

  return {
    firstName: data.firstName,
    tasks,
    minutes: about(minutes),
    week: weekSoFar(data.homework.work, today),
    win: recentWin(data, runs, today),
    daysLeft: daysLeft !== null && daysLeft > 0 ? daysLeft : null,
  };
}

/** The first day a student who has not come back since is written to no more. */
export const quietSince = (today: string) => addDayKey(today, -7);

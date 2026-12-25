/*
 * The parent's daily email at 8 PM (founder, 2026-11-11 and 2026-12-22): on a good day, what got done and
 * one real win; on a day with nothing done, kindly, what is waiting and one small thing the parent can do.
 * It is a short brief for the evening; the portal's Day page, which its button opens, has the rest. The
 * tasks are today.ts's, so the email, the portal and the student's own page name the same work.
 *
 * It looks like the student's email (src/lib/daily-email/look.ts). Sending lives in ./daily-email-run.ts
 * and is off unless DAILY_PARENT_EMAIL=on. Pure.
 */
import { button, line, panel, quote, sheet, taskRows, weekBar } from "@/lib/mail/look";
import type { PortalData } from "@/lib/portal/data";
import { raised, type MoveRun } from "@/lib/skills/moves";
import { howLong } from "@/lib/study-plan/summary";
import { dayLabel, type DailyReport } from "./daily-report-build";
import { dayView, examOn, mendedLine, withEarly, type DayTask, type DayView } from "./today";
import { scoreOf } from "./view";

export interface DailyEmail {
  name: string;
  /** "Tuesday, December 22". */
  day: string;
  /** Something was done or practiced. */
  good: boolean;
  tasks: DayTask[];
  done: number;
  of: number;
  minutes: number;
  /** One real thing from today, the biggest; null when there is none. */
  win: string | null;
  /** On a day with nothing done: the smallest piece waiting. */
  small: DayTask | null;
  week: DayView["week"];
  score: number | null;
  note: { from: string | null; body: string } | null;
}

type Read = Pick<PortalData, "homework" | "today" | "prefs" | "skills" | "streak"> & {
  student: Pick<PortalData["student"], "log" | "exams" | "days" | "now">;
};

/** Right on this many of ten, over this many questions, is worth telling. */
const GOOD_SKILL = { right: 0.8, questions: 5 };
/** Days in a row of the Challenge that count as a win. */
const STREAK = 3;

function winOf(
  name: string,
  data: Read,
  report: DailyReport,
  runs: readonly MoveRun[],
  today: string
): string | null {
  const exam = examOn(data.student, today, report.day);
  const mended = exam?.mended ? mendedLine(name, exam.mended) : "";
  if (exam && exam.before === null)
    return `${exam.score} on the first full-length exam. ${mended}`.trim();
  if (exam?.best) return `${exam.score} on today's exam, the best score yet. ${mended}`.trim();
  if (mended) return mended;
  const up = raised(runs, (name) => data.skills[name]?.level).filter((r) => r.day === report.day);
  if (up.length === 1) return `${up[0].name} is now Proficient.`;
  if (up.length > 1) return `${up.length} skills are now Proficient.`;
  const best = report.skills
    .filter((s) => s.answered >= GOOD_SKILL.questions && s.correct / s.answered >= GOOD_SKILL.right)
    .sort((a, b) => b.correct / b.answered - a.correct / a.answered || b.answered - a.answered)[0];
  if (best) return `${best.correct} of ${best.answered} right on ${best.label}.`;
  if (report.isToday && data.today.challengeDone && data.streak >= STREAK)
    return `The Challenge, ${data.streak} days in a row.`;
  return null;
}

/** The report's day as an email. `today` is the Central day the student's own page counts from. */
export function dailyEmail(
  name: string,
  data: Read,
  report: DailyReport,
  runs: readonly MoveRun[],
  today: string
): DailyEmail {
  const view = dayView(data, today, report.day);
  const tasks = withEarly(view.tasks, report.early);
  const done = tasks.filter((t) => t.state === "done").length;
  const good = done > 0 || report.answered > 0;
  const waiting = tasks.filter((t) => t.state === "todo");
  return {
    name,
    day: dayLabel(report.day),
    good,
    tasks,
    done,
    of: tasks.filter((t) => t.state !== "late").length,
    minutes: report.minutes,
    win: good ? winOf(name, data, report, runs, today) : null,
    small: good
      ? null
      : (waiting.find((t) => t.sort === "challenge") ??
        waiting.find((t) => t.sort === "daily") ??
        waiting[0] ??
        null),
    week: view.week,
    score: scoreOf(data.student).now,
    note: report.tutorNote,
  };
}

/** The heading, and the subject: the answer to "did they work today" before the email is opened. */
export function dailySubject(e: DailyEmail): string {
  if (!e.good) return `${e.name} hasn't practiced today`;
  if (e.done === 0) return `${e.name} practiced ${howLong(Math.max(1, e.minutes))} today`;
  if (e.done === e.of) return `${e.name} finished everything for today`;
  return `${e.name} did ${e.done} of ${e.of} today`;
}

/** The one small thing: "Ask Maya to do just the Challenge tonight. It's 2 questions, about 5 minutes." */
function ask(name: string, t: DayTask): string {
  const what =
    t.sort === "challenge"
      ? "just the Challenge tonight. It's 2 questions, about 5 minutes."
      : t.sort === "daily"
        ? "just the Daily 10 tonight. It takes about 15 minutes."
        : `just ${t.name} tonight.`;
  return `Ask ${name} to do ${what}`;
}

/** A long note is cut at its first 280 characters; the portal shows it whole. */
const brief = (text: string) =>
  text.length > 280 ? `${text.slice(0, 279).trimEnd()}\u2026` : text;

export function dailyHtml(
  e: DailyEmail,
  { day, home, stop }: { day: string; home: string; stop: string }
): string {
  const title = dailySubject(e);
  const rows = taskRows(e.tasks);
  const body = e.good
    ? [
        e.win ? panel(e.win, "win") : "",
        e.minutes > 0 && e.done > 0 ? line(`${howLong(e.minutes)} of practice.`) : "",
        rows,
        weekBar(e.week),
        e.score === null ? "" : line(`Predicted score ${e.score}.`),
        e.note ? quote(`From ${e.note.from ?? "the tutor"}`, brief(e.note.body)) : "",
        button(`See ${e.name}'s day`, day),
      ]
    : [
        line("That happens. Here is what's waiting."),
        rows,
        e.small ? panel(ask(e.name, e.small), "do") : "",
        button(`Remind ${e.name}`, home),
        e.week.done > 0 ? weekBar(e.week) : "",
        e.note ? quote(`From ${e.note.from ?? "the tutor"}`, brief(e.note.body)) : "",
      ];
  return sheet({
    picture: "lake-night",
    title,
    over: e.day,
    peek: e.good
      ? (e.win ?? `${e.week.done} of ${e.week.given} tasks done this week.`)
      : e.small
        ? ask(e.name, e.small)
        : "Here is what's waiting.",
    body: body.filter(Boolean).join("\n"),
    stop,
  });
}

/*
 * The student's daily email as HTML, on the sheet it shares with the parent's (src/lib/daily-email/look.ts).
 * Nothing here is decoration: every line is their own day.
 */
import { button, line, panel, sheet, taskRows, weekBar } from "@/lib/mail/look";
import { howLong } from "@/lib/study-plan/summary";
import type { StudentEmail } from "./model";

export const studentSubject = (e: StudentEmail) => {
  const n = e.tasks.length;
  return `${n} ${n === 1 ? "thing" : "things"} for today, about ${howLong(e.minutes)}`;
};

const days = (n: number) => (n === 1 ? "Your SAT is tomorrow." : `${n} days until your SAT.`);

export function studentHtml(
  e: StudentEmail,
  { today, stop }: { today: string; stop: string }
): string {
  return sheet({
    picture: "river-day",
    title: `${e.firstName ? `${e.firstName}, about` : "About"} ${howLong(e.minutes)} today`,
    peek: e.win ?? e.tasks.map((t) => t.name).join(", "),
    body: [
      e.win ? panel(e.win, "win") : "",
      taskRows(e.tasks.map((t) => ({ ...t, state: "todo" as const }))),
      button("Open Today", today),
      e.week.done > 0 ? weekBar(e.week) : "",
      e.daysLeft === null ? "" : line(days(e.daysLeft)),
    ]
      .filter(Boolean)
      .join("\n"),
    stop,
  });
}

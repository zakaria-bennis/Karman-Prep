/*
 * A piece of school homework in the words its student reads, in one place: the student's own Homework
 * (src/lib/student/homework.ts, src/lib/portal/homework.ts) and the teacher's Assign sheet, which shows
 * the piece before it is sent. Pure, and safe in the browser.
 */
import { formatLongDate } from "@/lib/school/terms";
import { addDays } from "@/lib/student/homework-model";

export type PieceKind = "skill_practice" | "domain_quiz" | "full_length_test";

/** How many questions each kind has: a skill set is eight (src/lib/play/server/play-runs.ts). */
export const PIECE_QUESTIONS: Record<PieceKind, number> = {
  skill_practice: 8,
  domain_quiz: 12,
  full_length_test: 98,
};

/** "today", "tomorrow", "Friday", "Dec 31"; "Dec 12" for a day gone by. Days are YYYY-MM-DD. */
export function dayWords(day: string, today: string): string {
  if (day === today) return "today";
  if (day === addDays(today, 1)) return "tomorrow";
  const at = new Date(`${day}T12:00:00Z`);
  const near = day > today && day < addDays(today, 7);
  return at.toLocaleDateString(
    "en-US",
    near
      ? { weekday: "long", timeZone: "UTC" }
      : { month: "short", day: "numeric", timeZone: "UTC" }
  );
}

/** "due Friday", or "was due Dec 12" once it is past. */
export const dueWords = (day: string, today: string): string =>
  `${day < today ? "was due" : "due"} ${dayWords(day, today)}`;

/** What a nudge says of homework: "Circles is due March 4.", or was, once it is past. */
export const nudgeLine = (title: string, day: string, today: string): string =>
  `${title} ${day < today ? "was" : "is"} due ${formatLongDate(day).replace(/, \d{4}$/, "")}.`;

/** The small line under a piece's name: "8 questions, due Friday". */
export const pieceLine = (questions: number, dueOn: string, today: string): string =>
  `${questions} questions, ${dueWords(dueOn, today)}`;

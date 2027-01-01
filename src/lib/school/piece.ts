/*
 * A piece of school homework in the words its student reads, in one place: the student's own Homework
 * (src/lib/student/homework.ts, src/lib/portal/homework.ts) and the teacher's Assign sheet, which shows
 * the piece before it is sent. Pure, and safe in the browser.
 */
import { formatLongDate } from "@/lib/school/terms";
import { addDays, centralDay } from "@/lib/student/homework-model";

export type PieceKind = "skill_practice" | "domain_quiz" | "full_length_test";

/** How many questions each kind has: a skill set is eight (src/lib/play/server/play-runs.ts). */
export const PIECE_QUESTIONS: Record<PieceKind, number> = {
  skill_practice: 8,
  domain_quiz: 12,
  full_length_test: 98,
};

/** "today", "tomorrow", "Friday", "Dec 31"; "Dec 12" for a day gone by, and "Jan 1, 2030" in another year. Days
 *  are YYYY-MM-DD. */
export function dayWords(day: string, today: string): string {
  if (day === today) return "today";
  if (day === addDays(today, 1)) return "tomorrow";
  const at = new Date(`${day}T12:00:00Z`);
  const near = day > today && day < addDays(today, 7);
  return at.toLocaleDateString(
    "en-US",
    near
      ? { weekday: "long", timeZone: "UTC" }
      : {
          month: "short",
          day: "numeric",
          year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
          timeZone: "UTC",
        }
  );
}

/** "January 7", and "January 1, 2030" in another year. */
export const longDay = (day: string, today: string): string =>
  day.slice(0, 4) === today.slice(0, 4)
    ? formatLongDate(day).replace(/, \d{4}$/, "")
    : formatLongDate(day);

/** "due Friday", or "was due Dec 12" once it is past. */
export const dueWords = (day: string, today: string): string =>
  `${day < today ? "was due" : "due"} ${dayWords(day, today)}`;

/** What a nudge says of homework: "Circles is due March 4.", or was, once it is past. */
export const nudgeLine = (title: string, day: string, today: string): string =>
  `${title} ${day < today ? "was" : "is"} due ${longDay(day, today)}.`;

/** The small line under a piece's name: "8 questions, due Friday". */
export const pieceLine = (questions: number, dueOn: string, today: string): string =>
  `${questions} questions, ${dueWords(dueOn, today)}`;

/** "Linear functions" for "Practice: Linear functions": among homework, a skill set needs no label. The quiz on
 *  an area has the students' name for it in its own title, and the teacher's here. */
export const plainTitle = (title: string): string =>
  title.replace(/^Practice: /, "").replace(/^Domain quiz: /, "Area quiz: ");

/** The name of each piece of a class's homework, by its id. Two of one name say for how many students, when they
 *  were sent to a few, and else the day they were set. */
export function namesApart(
  work: readonly {
    id: string;
    title: string;
    created_at: string;
    student_user_ids?: string[] | null;
    of: number;
  }[]
): Map<string, string> {
  const names = new Map(work.map((a) => [a.id, plainTitle(a.title)]));
  const say = (more: (a: (typeof work)[number]) => string) => {
    const now = [...names.values()];
    for (const a of work) {
      const name = names.get(a.id)!;
      if (now.filter((x) => x === name).length > 1) names.set(a.id, name + more(a));
    }
  };
  say((a) => (a.student_user_ids ? `, for ${a.of} ${a.of === 1 ? "student" : "students"}` : ""));
  say((a) => `, set ${setOn(a.created_at)}`);
  return names;
}
const setOn = (at: string): string =>
  formatLongDate(centralDay(at))
    .replace(/, \d{4}$/, "")
    .replace(/^(\w{3})\w*/, "$1");

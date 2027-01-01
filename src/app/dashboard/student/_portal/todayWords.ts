// What Today (Homework.tsx) works out about the day before it draws it. Pure.
import { maybeExamName, PLACEMENT_FORM } from "@/lib/exams/placement";

/** The two lines take turns on the screen: beside missed work, "Nothing due" alone would deny it. */
export const nothingDue = (missed: number): string[] =>
  missed ? [`${missed} missed this week`, "Nothing due today"] : ["Nothing due"];

/** An exam's name, and its name where there is little room. `made`: the design page's, which is a plain number. */
export const examNames = (form: number | null | undefined, made: boolean): [string, string] =>
  made
    ? [`Full-length exam ${form}`, `Exam ${form}`]
    : [maybeExamName(form), maybeExamName(form, true)];

/** Whether a full-length exam was finished in a week: `from` and `to` are its first and last day, counted from today.
 *  The placement exam is not the week's. */
export const tookOne = (
  student: { days: number; exams: readonly { day: number; form?: number }[] } | undefined,
  from: number,
  to: number
): boolean | undefined =>
  student?.exams.some(({ day, form }) => {
    const ago = day - student.days;
    return form !== PLACEMENT_FORM && ago >= from && ago <= to;
  });

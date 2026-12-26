// What the free practice test is, read from the exam itself (src/lib/exams/plan.ts), so the page can never
// say a number the exam does not keep.
import { BREAK_SECONDS, MODULE_INFO, MODULE_ORDER } from "@/lib/exams/plan";

export const TEST_MODULES = MODULE_ORDER.map((key) => {
  const { section, number, size, minutes } = MODULE_INFO[key];
  return { key, section, number, questions: size, minutes };
});
const sum = (of: (m: (typeof TEST_MODULES)[number]) => number) =>
  TEST_MODULES.reduce((all, m) => all + of(m), 0);

export const TEST_QUESTIONS = sum((m) => m.questions);
export const TEST_MINUTES = sum((m) => m.minutes);
export const BREAK_MINUTES = BREAK_SECONDS / 60;

/** "2 hours 14 minutes" */
export function hours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  return `${h} hour${h === 1 ? "" : "s"} ${minutes % 60} minutes`;
}

// What the founder reads about each part of the AI. Pure.
import type { AiPart } from "@/lib/ai/parts";
import type { SpendJob } from "@/lib/ai/spend";

/** As the student's screen names it, where it does. */
export const PART_NAMES: Record<AiPart, string> = {
  tutor: "Ask about this question",
  voice: "Talking to Karman",
  work: "Check my work",
  remix: "Try one like it",
  session: "Session notes",
};
export const PART_DOES: Record<AiPart, string> = {
  tutor: "Answers a student\u2019s question, and remembers what they mixed up.",
  voice: "The same tutor, out loud. For Pro, Cohort and Private.",
  work: "Finds the line where the math went wrong, on the screen or in a photo of paper, and remembers it.",
  remix: "A new question on the same mistake. It steers the study plan.",
  session: "Reads each session\u2019s transcript, and remembers what the student mixed up.",
};

/** The AI that has no switch here. */
export const OTHER_JOBS: readonly [SpendJob, string][] = [
  ["message-check", "Check on chat messages"],
  ["after-hours", "Chat at night"],
  ["site-ask", "Questions on the website"],
  ["contact", "Contact message sorting"],
  ["status", "Session statuses"],
  ["homework", "Homework picks"],
  ["recap", "Recap drafts"],
  ["message-drafts", "Reply drafts"],
  ["score-report", "Score reports"],
];

export const dollars = (micros: number): string => {
  const n = micros / 1_000_000;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
/** What one use costs: under a dollar it is read in cents. */
export const each = (micros: number, calls: number): string => {
  const cents = micros / Math.max(1, calls) / 10_000;
  return cents >= 100 ? dollars(cents * 10_000) : `${cents.toFixed(1)}\u00a2`;
};

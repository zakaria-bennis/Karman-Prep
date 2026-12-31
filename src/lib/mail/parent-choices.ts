/* The emails a parent turns on and off one by one in Account, Updates (founder, 2026-12-30: one switch per email).
 * Pure, safe on the client. */
import type { MailId } from "./switches";

export const PARENT_CHOICES = [
  { id: "parent/week", name: "Weekly summary", note: "Sunday evening" },
  { id: "parent/exam-done", name: "Exam finished", note: "With the score" },
  { id: "parent/hours-low", name: "Private hours running low", note: "At two hours left" },
  { id: "parent/sat-week", name: "SAT coming up", note: "A week before" },
  { id: "parent/scores-out", name: "SAT scores out", note: "The day they come out" },
  { id: "parent/chat-waiting", name: "Chat answered", note: "When you haven't seen it" },
] as const satisfies readonly { id: MailId; name: string; note: string }[];

export type ParentChoice = (typeof PARENT_CHOICES)[number]["id"];
export const PARENT_CHOICE_IDS = PARENT_CHOICES.map((c) => c.id) as [
  ParentChoice,
  ...ParentChoice[],
];

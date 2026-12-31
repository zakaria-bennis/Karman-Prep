// Practice questions written for these mockups. None is from the question bank: this repository is public.
import type { Subject } from "./words";

export interface Question {
  id: string;
  subject: Subject;
  text: string;
  ask: string;
  choices: readonly string[];
}
export const QUESTIONS: readonly Question[] = [
  {
    id: "candle",
    subject: "Math",
    text: "A candle is 24 centimeters tall when it is lit, and it burns down at a constant rate. After 3 hours it is 18 centimeters tall.",
    ask: "How many hours after it was lit will the candle be 4 centimeters tall?",
    choices: ["8", "10", "12", "14"],
  },
  {
    id: "glaze",
    subject: "Reading and Writing",
    text: "Potter Ilse Marrow tests every new glaze on a small tile before she uses it on a bowl. ______ she has ruined very few bowls in twenty years.",
    ask: "Which choice completes the text with the most logical transition?",
    choices: ["As a result,", "Nevertheless,", "For example,", "Meanwhile,"],
  },
  {
    id: "minimum",
    subject: "Math",
    text: "The function f is defined by f(x) = x² − 10x + 31.",
    ask: "What is the minimum value of f(x)?",
    choices: ["5", "6", "10", "31"],
  },
  {
    id: "clock",
    subject: "Reading and Writing",
    text: "The town’s oldest clock, a brass table clock built in ______ still keeps time to within a minute a day.",
    ask: "Which choice completes the text so that it conforms to the conventions of Standard English?",
    choices: ["1612", "1612,", "1612;", "1612:"],
  },
];

/** One at random from what they teach, never the one they just had. */
export function pickQuestion(subjects: readonly Subject[], not?: string, first = false): Question {
  const all = QUESTIONS.filter((q) => !subjects.length || subjects.includes(q.subject));
  const fresh = all.filter((q) => q.id !== not);
  const from = fresh.length ? fresh : all;
  return from[first ? 0 : Math.floor(Math.random() * from.length)];
}

// What the student chose in Settings, Quizzes and calculator, for the quiz on this page: whether a quiz opens
// with its timer in view, and the calculator's angle. The portal's settings store keeps it up to date; the pages
// outside the portal (/learn) are handed it by the server (QuizChoices.tsx). Kept in memory only.
import { calculatorWindowStore } from "@/components/calculator/calculator-window-store";
import type { Prefs } from "@/lib/portal/prefs";

export type QuizChoices = Pick<Prefs, "showClock" | "angle">;

const START: QuizChoices = { showClock: true, angle: "rad" };
let now: QuizChoices = START;

export const quizChoices = (): QuizChoices => now;
export const angleModeOf = (angle: QuizChoices["angle"]) =>
  angle === "deg" ? ("degrees" as const) : ("radians" as const);

export function keepQuizChoices(next: Partial<QuizChoices>) {
  const before = now;
  now = { ...START, ...now, ...next };
  if (now.angle === before.angle) return;
  // a calculator already used on this page carries its own settings on: the newer choice wins
  const { preferences } = calculatorWindowStore.get();
  if (preferences)
    calculatorWindowStore.set({
      preferences: { ...preferences, angleMode: angleModeOf(now.angle) },
    });
}

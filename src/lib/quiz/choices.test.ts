import { expect, it } from "vitest";
import { calculatorWindowStore } from "@/components/calculator/calculator-window-store";
import { angleModeOf, keepQuizChoices, quizChoices } from "./choices";

it("opens as before until a student chooses", () => {
  expect(quizChoices()).toEqual({ showClock: true, angle: "rad" });
});

it("keeps one choice when the other changes", () => {
  keepQuizChoices({ showClock: false });
  keepQuizChoices({ angle: "deg" });
  expect(quizChoices()).toEqual({ showClock: false, angle: "deg" });
  expect(angleModeOf(quizChoices().angle)).toBe("degrees");
});

it("a new angle reaches a calculator already used on the page, and nothing else of it changes", () => {
  type Kept = NonNullable<ReturnType<typeof calculatorWindowStore.get>["preferences"]>;
  const was = { angleMode: "degrees", other: "kept" } as unknown as Kept;
  calculatorWindowStore.set({ preferences: was });
  keepQuizChoices({ showClock: true });
  expect(calculatorWindowStore.get().preferences).toBe(was);
  keepQuizChoices({ angle: "rad" });
  expect(calculatorWindowStore.get().preferences).toEqual({ ...was, angleMode: "radians" });
});

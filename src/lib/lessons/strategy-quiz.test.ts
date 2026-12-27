import { expect, it } from "vitest";
import { strategyQuizFor } from "@/lib/lessons";
it("gives the strategy quiz no bold stars", async () => {
  const quiz = await strategyQuizFor("m-solving-linear-equations");
  expect(quiz.length).toBeGreaterThan(0);
  expect(JSON.stringify(quiz)).not.toContain("**");
  expect(quiz.some((q) => q.why.includes("Skipped term"))).toBe(true);
});

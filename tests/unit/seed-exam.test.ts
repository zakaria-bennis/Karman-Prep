import { describe, expect, it } from "vitest";
import { examRows, MATH_SIZE, RW_SIZE } from "../../scripts/dev/seed-exam";

describe("the dev-fixture exam", () => {
  const { questions, choices, items } = examRows();

  it("fills every module whole, with two trial items each", () => {
    expect(questions).toHaveLength(3 * RW_SIZE + 3 * MATH_SIZE);
    for (const section of ["reading", "math"] as const)
      for (const kind of ["module1", "easier", "harder"]) {
        const slot = items.filter((i) => i.section === section && i.module === kind);
        expect(slot).toHaveLength(section === "reading" ? RW_SIZE : MATH_SIZE);
        expect(slot.filter((i) => i.trial)).toHaveLength(2);
        expect(new Set(slot.map((i) => i.position)).size).toBe(slot.length);
      }
  });

  it("uses each question once, all invented, held back from practice", () => {
    expect(new Set(items.map((i) => i.question_id)).size).toBe(items.length);
    for (const q of questions) {
      expect(String(q.question_text)).toMatch(/^DEV FIXTURE \(invented\)\./);
      expect(q).toMatchObject({ origin: "original", pool: "test", source_pdf: "dev-fixture" });
    }
    expect(new Set(choices.map((c) => c.id)).size).toBe(choices.length);
  });
});

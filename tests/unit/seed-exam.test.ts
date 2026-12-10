import { describe, expect, it } from "vitest";
import { loweredOf } from "@/lib/exams/build-twenty";
import { checkModules } from "@/lib/exams/rebuild";
import { MODULE_SHAPE } from "@/lib/sat-engine/blueprint";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import { EXAM_FORM, examRows } from "../../scripts/dev/seed-exam";

// The invented placement exam CI takes end to end (scripts/dev/seed-exam.ts) keeps every rule a real
// exam keeps: built by the real build, checked by the real checks.
describe("the dev-fixture exam", () => {
  const { built, pool, questions, choices, items } = examRows();
  const byId = new Map(pool.map((p) => [p.id, p.engine]));
  const checks = checkModules(items, byId, loweredOf([{ ...built, form: EXAM_FORM }]));
  const KINDS = ["module1", "easier", "harder"] as const;

  it("fills every module whole, with no shortfall and nothing lowered", () => {
    expect(checks).toHaveLength(6);
    for (const panel of built.sections)
      for (const kind of KINDS) {
        const report = built.report[panel.section][kind];
        expect(report.size).toBe(MODULE_SHAPE[panel.section].size);
        expect(report.trial).toBe(MODULE_SHAPE[panel.section].pretest);
        expect(report.shortfall).toBe(0);
        expect(report.shrunk).toEqual([]);
      }
  });

  it("keeps the real order and mix: no problem the exam checks find", () => {
    expect(checks.flatMap((c) => c.problems)).toEqual([]);
  });

  it("never puts a trial question in a module's first two or last two places", () => {
    for (const section of ["reading", "math"] as const)
      for (const kind of KINDS) {
        const slot = items
          .filter((i) => i.section === section && i.module === kind)
          .sort((a, b) => a.position - b.position);
        const trials = slot.flatMap((i, n) => (i.trial ? [n] : []));
        expect(trials).toHaveLength(2);
        for (const n of trials) {
          expect(n).toBeGreaterThanOrEqual(2);
          expect(n).toBeLessThan(slot.length - 2);
        }
      }
  });

  it("mixes Reading and Writing across every block of the blueprint, not three types", () => {
    const types = new Set(
      items.filter((i) => i.section === "reading").map((i) => byId.get(i.question_id)!.type)
    );
    expect(types.size).toBeGreaterThan(15);
    const spec = moduleSpec("reading", "module1");
    const blocks = new Set(
      items
        .filter((i) => i.section === "reading" && i.module === "module1")
        .map(
          (i) =>
            spec.blocks.find((b) => b.types?.some((t) => t.id === byId.get(i.question_id)!.type))
              ?.id
        )
    );
    for (const block of spec.blocks.filter((b) => b.min > 0)) expect(blocks).toContain(block.id);
  });

  it("stores only the questions it uses, each once, all invented and held back", () => {
    expect(new Set(items.map((i) => i.question_id)).size).toBe(items.length);
    expect(questions).toHaveLength(items.length);
    for (const q of questions) {
      expect(String(q.question_text)).toMatch(/^DEV FIXTURE \(invented\)\./);
      expect(q).toMatchObject({ origin: "original", pool: "test", source_pdf: "dev-fixture" });
    }
    expect(new Set(choices.map((c) => c.id)).size).toBe(choices.length);
  });
});

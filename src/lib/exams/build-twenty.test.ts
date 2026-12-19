import { describe, expect, it } from "vitest";
import { MODULE_SHAPE, difficultyCounts, difficultyMix } from "@/lib/sat-engine/blueprint";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem } from "@/lib/sat-engine/params";
import { syntheticPool } from "@/lib/sat-engine/simulate";
import { FORMS, buildForms, buildPlacementForm, formRows, loweredOf } from "./build-twenty";
import { checkModules, duplicateProblems } from "./rebuild";

// The whole build of the twenty full-length exams, as scripts/exams/build-forms.ts runs it, on
// invented questions only (made-up ids; no bank question appears here). Each test proves one of the
// founder's rules (2026-11-12 and 2026-12-05): the real SAT's order and mix of question types in every
// module, the release exams' difficulty mix, standard or hard forms only (never easy), roughly the
// same mix on every form, and no question or family on two exams.

const RW_DOMAIN: Record<string, string> = {
  words_in_context: "craft_structure",
  text_structure_purpose: "craft_structure",
  cross_text: "craft_structure",
  central_ideas: "info_ideas",
  command_of_evidence: "info_ideas",
  inferences: "info_ideas",
  conventions: "conventions",
  transitions: "expression_ideas",
  rhetorical_synthesis: "expression_ideas",
};

/** `per` made-up Reading and Writing questions of every rating for each 72-skill type. */
function rwPool(per: number): EngineItem[] {
  const items: EngineItem[] = [];
  for (const block of moduleSpec("reading", "module1").blocks)
    for (const type of block.types ?? [])
      for (let difficulty = 1; difficulty <= 7; difficulty++)
        for (let n = 0; n < per; n++) {
          const id = `rw-${type.id}-${difficulty}-${n}`;
          items.push({
            id,
            section: "reading",
            domainId: RW_DOMAIN[block.id],
            skillId: block.skills?.[0] ?? "rw-skill-subject-verb-agreement",
            type: type.id,
            difficulty,
            format: "multiple-choice",
            family: id,
          });
        }
  return items;
}

// Large enough that no share of the pool runs dry (40 a type and rating in Reading and Writing, 400 a
// skill in Math): the live bank is larger than one module's needs in every block, and a thin pool is
// reported by the build itself (shortfall, shrunk blocks, the difficulty target against what it got).
const pool = [
  ...rwPool(40),
  ...syntheticPool({
    seed: 7,
    perSkill: 400,
    truthNoise: 0,
    ratingWeights: [1, 1, 1, 1, 1, 1, 1].map((w) => w / 7),
  }).items.filter((item) => item.section === "math"),
];
const byId = new Map(pool.map((item) => [item.id, item]));
const all = Array.from({ length: FORMS }, (_, i) => i + 1);
const forms = buildForms(pool, all);
const rows = formRows(forms);
const checks = checkModules(rows, byId, loweredOf(forms));
const KINDS = ["module1", "easier", "harder"] as const;

/** One module as stored (exam_form_items, by position): what a sitting serves, in order. */
const stored = (form: number, section: "reading" | "math", module: string) =>
  rows
    .filter((r) => r.form === form && r.section === section && r.module === module)
    .sort((a, b) => a.position - b.position)
    .map((r) => ({ item: byId.get(r.question_id)!, trial: r.trial }));

describe("the twenty full-length exams", () => {
  it("builds all twenty, every module whole", () => {
    expect(forms.map((f) => f.form)).toEqual(all);
    expect(checks).toHaveLength(FORMS * 6);
    for (const form of forms)
      for (const panel of form.sections)
        for (const kind of KINDS) {
          const report = form.report[panel.section][kind];
          expect(report.size).toBe(MODULE_SHAPE[panel.section].size);
          expect(report.trial).toBe(MODULE_SHAPE[panel.section].pretest);
          expect(report.shortfall).toBe(0);
        }
  });

  it("every module keeps the real SAT's order and mix of question types, with no problem at all", () => {
    expect(checks.flatMap((c) => c.problems)).toEqual([]);
    expect(checks.filter((c) => c.outOfOrder > 0)).toEqual([]);
    expect(checks.filter((c) => c.outsideRange.length > 0)).toEqual([]);
  });

  it("Reading and Writing runs block by block in the real order, easier to harder inside a block", () => {
    for (const form of all) {
      for (const kind of KINDS) {
        const spec = moduleSpec("reading", kind);
        const order = spec.blocks.map((b) => b.id);
        const slots = stored(form, "reading", kind);
        const blockIds = slots.map(
          (s) => spec.blocks.find((b) => b.types?.some((t) => t.id === s.item.type))!.id
        );
        // the blocks come in the blueprint's order, each in one run
        const runs = blockIds.filter((id, i) => id !== blockIds[i - 1]);
        expect(new Set(runs).size).toBe(runs.length);
        expect(runs).toEqual(order.filter((id) => runs.includes(id)));
        // Words in context opens every module, as on every real exam measured
        expect(blockIds[0]).toBe("words_in_context");
        // inside a block, scored questions never get easier
        for (const id of runs) {
          const ratings = slots
            .filter((s, i) => blockIds[i] === id && !s.trial)
            .map((s) => s.item.difficulty);
          expect(ratings).toEqual([...ratings].sort((a, b) => a - b));
        }
      }
    }
  });

  it("Math runs easiest to hardest, with 5 to 7 typed answers in every module", () => {
    for (const form of all) {
      for (const kind of KINDS) {
        const slots = stored(form, "math", kind);
        const scored = slots.filter((s) => !s.trial).map((s) => s.item.difficulty);
        expect(scored).toEqual([...scored].sort((a, b) => a - b));
        const typed = slots.filter((s) => s.item.format === "student-produced").length;
        expect(typed).toBeGreaterThanOrEqual(5);
        expect(typed).toBeLessThanOrEqual(7);
      }
    }
  });

  it("keeps trial questions away from the first two and last two places", () => {
    for (const form of all)
      for (const section of ["reading", "math"] as const)
        for (const kind of KINDS) {
          const slots = stored(form, section, kind);
          slots.forEach((s, i) => {
            if (s.trial) {
              expect(i).toBeGreaterThanOrEqual(2);
              expect(i).toBeLessThan(slots.length - 2);
            }
          });
        }
  });

  it("matches the release exams' difficulty mix in every module", () => {
    for (const form of forms)
      for (const panel of form.sections)
        for (const kind of KINDS) {
          const { target, got } = form.report[panel.section][kind].difficulty;
          const scored = MODULE_SHAPE[panel.section].size - MODULE_SHAPE[panel.section].pretest;
          expect(target).toEqual(
            difficultyCounts(difficultyMix(panel.section, kind, form.level), scored)
          );
          // A block's own size can move a question one rating; never more than two in a module.
          const off = target.reduce((sum, t, i) => sum + Math.abs(t - got[i]), 0) / 2;
          expect(off).toBeLessThanOrEqual(2);
        }
  });

  it("is standard or hard, in turns, never easy; hard forms are harder", () => {
    expect(forms.map((f) => f.level)).toEqual(
      all.map((form) => (form % 2 === 1 ? "standard" : "hard"))
    );
    const mean = (level: string, section: "reading" | "math") => {
      const list = forms
        .filter((f) => f.level === level)
        .map((f) => f.report[section].module1.meanDifficulty);
      return list.reduce((s, x) => s + x, 0) / list.length;
    };
    for (const section of ["reading", "math"] as const)
      expect(mean("hard", section)).toBeGreaterThan(mean("standard", section));
  });

  it("gives every exam roughly the same mix: each block's count stays inside its real range", () => {
    for (const section of ["reading", "math"] as const)
      for (const kind of KINDS)
        for (const block of moduleSpec(section, kind).blocks) {
          const counts = forms.map((f) => f.report[section][kind].blocks[block.id] ?? 0);
          expect(Math.min(...counts)).toBeGreaterThanOrEqual(block.min);
          expect(Math.max(...counts)).toBeLessThanOrEqual(block.max);
        }
  });

  it("never puts a question or a family on two exams", () => {
    expect(duplicateProblems(rows, (id) => byId.get(id)?.family)).toEqual([]);
    expect(new Set(rows.map((r) => r.question_id)).size).toBe(rows.length);
  });

  it("builds the same exams from the same pool", () => {
    expect(formRows(buildForms(pool, [1, 2]))).toEqual(rows.filter((r) => r.form <= 2));
  });
});

describe("the placement exam", () => {
  const usable = pool.filter((item) => item.difficulty >= 4);
  const form = buildPlacementForm(usable);
  const placementRows = formRows([form]);
  const placementChecks = checkModules(placementRows, byId, loweredOf([form]));

  it("keeps the real SAT's order and mix of question types in all six modules", () => {
    expect(placementChecks).toHaveLength(6);
    expect(placementChecks.flatMap((c) => c.problems)).toEqual([]);
  });

  it("puts its harder Module 2 above its easier one in both sections", () => {
    for (const section of ["reading", "math"] as const)
      expect(form.report[section].harder.meanDifficulty).toBeGreaterThan(
        form.report[section].easier.meanDifficulty
      );
  });
});

describe("the level the Exams page shows", () => {
  it("is the level each of the twenty is built at", async () => {
    const { LEVELS } = await import("./build-twenty");
    const { examLevel, PLACEMENT_FORM } = await import("./placement");
    for (let form = 1; form <= 20; form++)
      expect(examLevel(form)).toBe(LEVELS[(form - 1) % LEVELS.length]);
    expect(examLevel(PLACEMENT_FORM)).toBeNull();
  });
});

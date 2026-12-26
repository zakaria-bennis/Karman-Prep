import { describe, expect, it } from "vitest";
import { assembleSection, type SectionPanel } from "@/lib/sat-engine/assemble";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem } from "@/lib/sat-engine/params";
import { syntheticPool } from "@/lib/sat-engine/simulate";
import {
  checkModules,
  duplicateProblems,
  formChanges,
  formsInUse,
  outOfOrder,
  rebuildScope,
  withoutKept,
  type FormItemRow,
} from "./rebuild";

// Invented questions only: ids are made-up strings, no bank question appears here.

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

/** `per` made-up Reading and Writing questions of every rating for each Library skill type. */
function rwPool(per: number, prefix: string): EngineItem[] {
  const items: EngineItem[] = [];
  for (const block of moduleSpec("reading", "module1").blocks)
    for (const type of block.types ?? [])
      for (let difficulty = 1; difficulty <= 7; difficulty++)
        for (let n = 0; n < per; n++) {
          const id = `${prefix}-${type.id}-${difficulty}-${n}`;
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

const reading = rwPool(4, "rw");
const math = syntheticPool({ seed: 3, perSkill: 60, truthNoise: 0 }).items.filter(
  (item) => item.section === "math"
);
const pool = [...reading, ...math];
const byId = new Map(pool.map((item) => [item.id, item]));
const familyOf = (id: string) => byId.get(id)?.family;

/** One exam built by the real assembler from `from`, as exam_form_items rows. */
function exam(form: number, from: readonly EngineItem[], used = new Set<string>()): FormItemRow[] {
  const panels: SectionPanel[] = (["reading", "math"] as const).map((section) => {
    const items = from.filter((item) => item.section === section);
    return assembleSection(items, {
      section,
      level: "standard",
      seed: `exam-${form}`,
      used,
      pretestPool: items,
    });
  });
  return panels.flatMap((panel) =>
    (["module1", "easier", "harder"] as const).flatMap((module) =>
      panel[module].slots.map((slot, position) => ({
        form,
        section: panel.section,
        module,
        position,
        question_id: slot.item.id,
        trial: slot.pretest,
      }))
    )
  );
}

describe("a rebuild never reuses another exam's questions", () => {
  const placement = exam(99, pool);

  it("the old way (build from the whole pool) reuses placement questions, and the check catches it", () => {
    const old = exam(1, pool);
    const problems = duplicateProblems([...placement, ...old], familyOf);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.some((p) => p.includes("exam 99") && p.includes("exam 1"))).toBe(true);
  });

  it("the new way leaves out every kept exam's questions and their families", () => {
    const free = withoutKept(pool, placement);
    const kept = new Set(placement.map((row) => row.question_id));
    expect(free.some((item) => kept.has(item.id))).toBe(false);
    const rebuilt = exam(1, free);
    expect(duplicateProblems([...placement, ...rebuilt], familyOf)).toEqual([]);
  });

  it("drops a question whose family a kept exam holds, even with a different id", () => {
    const twin: EngineItem = { ...byId.get(placement[0].question_id)!, id: "rw-twin" };
    const free = withoutKept([...pool, twin], placement);
    expect(free.find((item) => item.id === "rw-twin")).toBeUndefined();
    const rows: FormItemRow[] = [
      placement[0],
      { ...placement[0], form: 2, question_id: "rw-twin" },
    ];
    const family = (id: string) => (id === "rw-twin" ? twin.family : familyOf(id));
    expect(duplicateProblems(rows, family)).toEqual([`family of rw-twin in exam 99 and exam 2`]);
  });

  it("drops the siblings of a kept question that is no longer in the pool (hidden since)", () => {
    const hidden = placement[0].question_id;
    const sibling: EngineItem = { ...byId.get(hidden)!, id: "rw-sibling" };
    const withoutHidden = [...pool.filter((item) => item.id !== hidden), sibling];
    // Without the family read from the bank, the sibling slips through...
    expect(withoutKept(withoutHidden, placement).some((i) => i.id === "rw-sibling")).toBe(true);
    // ...with it, it does not.
    const families = new Map([[hidden, sibling.family]]);
    expect(withoutKept(withoutHidden, placement, families).some((i) => i.id === "rw-sibling")).toBe(
      false
    );
  });

  it("several new exams with one shared set of families never share a question", () => {
    const free = withoutKept(pool, placement);
    const used = new Set<string>();
    const rows = [1, 2, 3].flatMap((form) => exam(form, free, used));
    expect(duplicateProblems([...placement, ...rows], familyOf)).toEqual([]);
  });
});

describe("every module passes the order and mix blueprint", () => {
  const rows = exam(1, pool);

  it("an exam from the assembler has no problems", () => {
    const checks = checkModules(rows, byId);
    expect(checks).toHaveLength(6);
    for (const check of checks.filter((c) => c.section === "reading"))
      expect(check.problems).toEqual([]);
    for (const check of checks.filter((c) => c.section === "math")) {
      expect(check.outOfOrder).toBe(0);
      expect(check.outsideRange).toEqual([]);
    }
  });

  it("flags Reading and Writing ordered the old way (Domain by Domain, then by rating)", () => {
    const slots = rows.filter((r) => r.section === "reading" && r.module === "module1");
    const scored = slots.filter((r) => !r.trial);
    const domainOrder = ["craft_structure", "info_ideas", "conventions", "expression_ideas"];
    const old = [...scored].sort(
      (a, b) =>
        domainOrder.indexOf(byId.get(a.question_id)!.domainId) -
          domainOrder.indexOf(byId.get(b.question_id)!.domainId) ||
        byId.get(a.question_id)!.difficulty - byId.get(b.question_id)!.difficulty
    );
    const trials = slots.filter((r) => r.trial);
    const reordered = [
      ...old.slice(0, 5),
      trials[0],
      ...old.slice(5, 15),
      trials[1],
      ...old.slice(15),
    ].map((r, position) => ({ ...r, position }));
    const [check] = checkModules(reordered, byId);
    expect(check.outOfOrder).toBeGreaterThan(0);
    expect(check.problems.some((p) => p.endsWith("out of order"))).toBe(true);
  });

  it("flags Math with a scored question easier than the one before it", () => {
    const slots = rows.filter((r) => r.section === "math" && r.module === "module1");
    const scored = slots.map((r, i) => ({ r, i })).filter((x) => !x.r.trial);
    const first = scored[0];
    const last = scored[scored.length - 1];
    expect(byId.get(last.r.question_id)!.difficulty).toBeGreaterThan(
      byId.get(first.r.question_id)!.difficulty
    );
    const swapped = slots.map((r, i) =>
      i === first.i
        ? { ...r, question_id: last.r.question_id }
        : i === last.i
          ? { ...r, question_id: first.r.question_id }
          : r
    );
    const [check] = checkModules(swapped, byId);
    expect(check.outOfOrder).toBeGreaterThan(0);
  });

  it("flags a module of the wrong size, trial questions at the edges, and a block outside its range", () => {
    const slots = rows
      .filter((r) => r.section === "reading" && r.module === "module1")
      .map((r) => ({ ...r }));
    slots[0].trial = true;
    const [edge] = checkModules(slots, byId);
    expect(edge.problems.some((p) => p.includes("trial at 0"))).toBe(true);
    expect(edge.problems.some((p) => p.includes("3 trial questions"))).toBe(true);
    const [short] = checkModules(slots.slice(0, 20), byId);
    expect(short.problems.some((p) => p.includes("20 questions"))).toBe(true);
    expect(short.outsideRange.length).toBeGreaterThan(0);
  });

  it("lets a block the build lowered for a thin pool go below its minimum", () => {
    const slots = rows.filter((r) => r.section === "reading" && r.module === "module1");
    const spec = moduleSpec("reading", "module1");
    const last = spec.blocks[spec.blocks.length - 1];
    // Replace the last block's questions with more of the block before it (still in order).
    const before = reading.filter(
      (item) =>
        item.type &&
        spec.blocks[spec.blocks.length - 2].types?.some((t) => t.id === item.type) &&
        !slots.some((r) => r.question_id === item.id)
    );
    let k = 0;
    const thin = slots.map((r) => {
      const item = byId.get(r.question_id)!;
      if (!last.types?.some((t) => t.id === item.type) || r.trial) return r;
      return { ...r, question_id: before[k++].id };
    });
    const [strict] = checkModules(thin, byId);
    expect(strict.outsideRange).toContain(last.id);
    const [eased] = checkModules(thin, byId, new Map([["1|reading|module1", [last.id]]]));
    expect(eased.outsideRange).not.toContain(last.id);
  });

  it("flags a Math module with too few typed answers", () => {
    const slots = rows.filter((r) => r.section === "math" && r.module === "module1");
    const allChoice = new Map(byId);
    for (const r of slots)
      allChoice.set(r.question_id, { ...byId.get(r.question_id)!, format: "multiple-choice" });
    const [check] = checkModules(slots, allChoice);
    expect(check.typed).toBe(0);
    expect(check.problems.some((p) => p.endsWith("0 typed answers"))).toBe(true);
  });

  it("counts the fewest moves to put a list in order", () => {
    expect(outOfOrder([0, 1, 2, 3])).toBe(0);
    expect(outOfOrder([0, 2, 1, 3])).toBe(1);
    expect(outOfOrder([3, 2, 1, 0])).toBe(3);
    expect(outOfOrder([0, 0, 1, 1])).toBe(0);
  });
});

describe("an exam with a sitting in progress is kept", () => {
  const stored: FormItemRow[] = [1, 2, 3, 99].map((form) => ({
    form,
    section: "math",
    module: "module1",
    position: 0,
    question_id: `q-${form}`,
    trial: false,
  }));

  it("finds the exams in use from open sittings only", () => {
    expect([
      ...formsInUse([
        { form: 2, completedAt: null },
        { form: 3, completedAt: "2026-12-01T10:00:00Z" },
      ]),
    ]).toEqual([2]);
  });

  it("builds only the wanted exams not in use, and keeps every other stored exam", () => {
    const scope = rebuildScope(stored, [1, 2, 3], [{ form: 2, completedAt: null }]);
    expect(scope).toEqual({ build: [1, 3], keep: [2, 99], inUse: [2] });
  });

  it("keeps the placement exam whenever the twenty are rebuilt", () => {
    expect(rebuildScope(stored, [1, 2, 3], []).keep).toEqual([99]);
  });

  it("builds nothing when the only exam asked for is in use", () => {
    const scope = rebuildScope(stored, [99], [{ form: 99, completedAt: null }]);
    expect(scope.build).toEqual([]);
    expect(scope.keep).toEqual([1, 2, 3, 99]);
  });

  it("says, for each exam, what stays, joins and leaves", () => {
    const next: FormItemRow[] = [
      { ...stored[0], question_id: "q-1" },
      { ...stored[0], position: 1, question_id: "q-new" },
    ];
    expect(formChanges(stored.slice(0, 2), next, [1])).toEqual([
      { form: 1, rebuilt: true, stay: 1, join: 1, leave: 0 },
      { form: 2, rebuilt: false, stay: 1, join: 0, leave: 0 },
    ]);
  });
});

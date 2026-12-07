/*
 * The rules a rebuild of the stored exams must keep (scripts/exams/build-forms.ts), apart from the database
 * so they can be tested. A rebuild found on 2026-12-05 would have reused 44 questions of the placement
 * exam and stopped halfway through its write; these rules make that impossible:
 *
 * - An exam with a sitting in progress is kept exactly as stored (a sitting also keeps its own copy of
 *   both Module 2s from its start: src/lib/exams/plan.ts).
 * - Every exam the rebuild does not build (the placement exam, and any exam in use) is kept, and the
 *   new exams take none of its questions and no question of the same family.
 * - No question and no family twice across every exam, new and kept.
 * - Every new module passes the blueprint: its size and trial count, the real order (Reading and Writing
 *   block by block, src/lib/sat-engine/module-blueprint.ts; Math scored questions easiest to hardest),
 *   each block's count inside its range (a block the build lowered for a thin pool may go below it),
 *   and the typed-answer range in Math.
 */
import { MODULE_SHAPE, type ModuleKind } from "@/lib/sat-engine/blueprint";
import { blockOf, moduleSpec, type BlockSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem, Section } from "@/lib/sat-engine/params";

/** One stored question of one exam, as in exam_form_items. */
export type FormItemRow = {
  form: number;
  section: Section;
  module: ModuleKind;
  position: number;
  question_id: string;
  trial: boolean;
};

export type SittingState = { form: number; completedAt: string | null };

/** Exams with a sitting in progress: a rebuild leaves them exactly as stored. */
export function formsInUse(sittings: readonly SittingState[]): Set<number> {
  return new Set(sittings.filter((s) => s.completedAt === null).map((s) => s.form));
}

/**
 * Which of the `wanted` exams a rebuild builds, and which stored exams it keeps as they are: every
 * stored exam it does not build, so the placement exam whenever only the twenty are wanted.
 */
export function rebuildScope(
  stored: readonly FormItemRow[],
  wanted: readonly number[],
  sittings: readonly SittingState[]
): { build: number[]; keep: number[]; inUse: number[] } {
  const busy = formsInUse(sittings);
  const build = wanted.filter((form) => !busy.has(form));
  const keep = [...new Set(stored.map((row) => row.form))]
    .filter((form) => !build.includes(form))
    .sort((a, b) => a - b);
  return { build, keep, inUse: wanted.filter((form) => busy.has(form)) };
}

/**
 * The pool without the questions the kept exams hold, and without any question of their families.
 * `keptFamilies` gives the family of kept questions the pool no longer has (one hidden since its exam
 * was built still has siblings in the pool); without it only the pool's own families count.
 */
export function withoutKept<T extends { id: string; family: string }>(
  pool: readonly T[],
  kept: readonly FormItemRow[],
  keptFamilies: ReadonlyMap<string, string> = new Map()
): T[] {
  const ids = new Set(kept.map((row) => row.question_id));
  const families = new Set(pool.filter((item) => ids.has(item.id)).map((item) => item.family));
  for (const id of ids) {
    const family = keptFamilies.get(id);
    if (family) families.add(family);
  }
  return pool.filter((item) => !ids.has(item.id) && !families.has(item.family));
}

/** Every question and family at most once across all the rows given (new and kept exams together). */
export function duplicateProblems(
  rows: readonly FormItemRow[],
  familyOf: (id: string) => string | undefined
): string[] {
  const problems: string[] = [];
  const seen = new Map<string, number>();
  const families = new Map<string, number>();
  for (const row of rows) {
    const other = seen.get(row.question_id);
    if (other !== undefined)
      problems.push(`question ${row.question_id} in exam ${other} and exam ${row.form}`);
    seen.set(row.question_id, row.form);
    const family = familyOf(row.question_id) ?? row.question_id;
    const otherFamily = families.get(family);
    if (otherFamily !== undefined && other === undefined)
      problems.push(`family of ${row.question_id} in exam ${otherFamily} and exam ${row.form}`);
    families.set(family, row.form);
  }
  return problems;
}

/** The fewest questions that would have to move for `ranks` to never go down. */
export function outOfOrder(ranks: readonly number[]): number {
  const tails: number[] = [];
  for (const r of ranks) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] <= r) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = r;
  }
  return ranks.length - tails.length;
}

export type ModuleCheck = {
  form: number;
  section: Section;
  module: ModuleKind;
  /** Reading and Writing: questions out of the real block order; Math: scored questions easier than
   *  the one before. */
  outOfOrder: number;
  /** Blocks whose count is outside the blueprint's range. */
  outsideRange: string[];
  /** Math only: typed answers in the module. */
  typed: number | null;
  problems: string[];
};

const key = (row: Pick<FormItemRow, "form" | "section" | "module">) =>
  `${row.form}|${row.section}|${row.module}`;

/**
 * Checks every module in `rows` against the blueprint. `items` gives each question's section, type,
 * skill, domain, rating and format; `lowered` names, per module ("form|section|module"), the blocks the
 * build lowered because the pool ran thin, which may then go below their minimum.
 */
export function checkModules(
  rows: readonly FormItemRow[],
  items: ReadonlyMap<string, EngineItem>,
  lowered: ReadonlyMap<string, readonly string[]> = new Map()
): ModuleCheck[] {
  const modules = new Map<string, FormItemRow[]>();
  for (const row of rows) modules.set(key(row), [...(modules.get(key(row)) ?? []), row]);
  const out: ModuleCheck[] = [];
  for (const [k, list] of [...modules.entries()].sort()) {
    const slots = [...list].sort((a, b) => a.position - b.position);
    const { form, section, module } = slots[0];
    const spec = moduleSpec(section, module);
    const shape = MODULE_SHAPE[section];
    const problems: string[] = [];
    const where = `exam ${form} ${section} ${module}`;
    if (slots.length !== shape.size) problems.push(`${where}: ${slots.length} questions`);
    if (slots.filter((s) => s.trial).length !== shape.pretest)
      problems.push(`${where}: ${slots.filter((s) => s.trial).length} trial questions`);
    slots.forEach((s, i) => {
      if (s.trial && (i < 2 || i > slots.length - 3)) problems.push(`${where}: trial at ${i}`);
    });
    const known = slots.map((s) => items.get(s.question_id));
    const missing = known.filter((item) => !item).length;
    if (missing) problems.push(`${where}: ${missing} questions not in the bank's checked pool`);
    const blocks = known.map((item) => (item ? blockOf(spec, item) : null));
    if (blocks.some((b, i) => known[i] && !b)) problems.push(`${where}: a question fits no block`);

    let order: number;
    if (spec.order === "blocks") {
      order = outOfOrder(
        blocks.filter((b): b is BlockSpec => !!b).map((b) => spec.blocks.indexOf(b))
      );
    } else {
      const scored = slots
        .map((s, i) => ({ s, item: known[i] }))
        .filter((x) => !x.s.trial && x.item)
        .map((x) => Math.round(x.item!.difficulty));
      order = scored.slice(1).filter((d, i) => d < scored[i]).length;
    }
    if (order) problems.push(`${where}: ${order} out of order`);

    const lowerable = new Set(lowered.get(k) ?? []);
    const outsideRange = spec.blocks
      .filter((b) => {
        const n = blocks.filter((x) => x === b).length;
        return n > b.max || (n < b.min && !lowerable.has(b.id));
      })
      .map((b) => b.id);
    if (outsideRange.length) problems.push(`${where}: outside range ${outsideRange.join(", ")}`);

    let typed: number | null = null;
    if (spec.typed) {
      typed = known.filter((item) => item?.format === "student-produced").length;
      if (typed < spec.typed.min || typed > spec.typed.max)
        problems.push(`${where}: ${typed} typed answers`);
    }
    out.push({ form, section, module, outOfOrder: order, outsideRange, typed, problems });
  }
  return out;
}

/** What happens to each stored exam: kept, or rebuilt with how many questions staying, joining, leaving. */
export function formChanges(
  stored: readonly FormItemRow[],
  next: readonly FormItemRow[],
  build: readonly number[]
) {
  const forms = [...new Set([...stored, ...next].map((row) => row.form))].sort((a, b) => a - b);
  return forms.map((form) => {
    const before = new Set(stored.filter((r) => r.form === form).map((r) => r.question_id));
    const after = new Set(next.filter((r) => r.form === form).map((r) => r.question_id));
    if (!build.includes(form))
      return { form, rebuilt: false, stay: before.size, join: 0, leave: 0 };
    const stay = [...after].filter((id) => before.has(id)).length;
    return { form, rebuilt: true, stay, join: after.size - stay, leave: before.size - stay };
  });
}

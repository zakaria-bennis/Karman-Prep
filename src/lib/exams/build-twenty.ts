/*
 * How the twenty full-length exams and the placement exam are built from a pool of questions, apart
 * from the database so it can be tested (scripts/exams/build-forms.ts reads the bank and writes; this
 * file only builds). The rules every build must keep are checked by src/lib/exams/rebuild.ts.
 *
 * - The pool is dealt into 20 equal shares, stratified by skill, difficulty and answer format, so Exam
 *   20 is as good as Exam 1. A form whose share runs dry borrows from the questions no later form holds.
 * - Each form: per section a Module 1 and an easier and a harder Module 2 that follow the measured
 *   order and mix of question types (src/lib/sat-engine/module-blueprint.ts) and difficulty mix
 *   (src/lib/sat-engine/blueprint.ts), 2 unscored trial questions in every module.
 * - Forms alternate standard and hard (founder, 2026-11-12: no form is easy).
 * - Math modules' typed answers are brought inside the measured range by swapping a question for one of
 *   the same skill and rating, so positions and order hold.
 */
import { stableHash } from "@/lib/catalog-practice/picker";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { assemblePlacementSection } from "@/lib/exams/placement-assemble";
import type { FormItemRow } from "@/lib/exams/rebuild";
import { assembleSection, type SectionPanel } from "@/lib/sat-engine/assemble";
import {
  MODULE_SHAPE,
  difficultyCounts,
  difficultyMix,
  type FormLevel,
  type ModuleKind,
} from "@/lib/sat-engine/blueprint";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem, Section } from "@/lib/sat-engine/params";

/** The full-length exams, numbered 1 to 20. */
export const FORMS = 20;
export const SEED = "karman-exams-2026-11-22";
export const LEVELS: readonly FormLevel[] = ["standard", "hard"];
export const PLACEMENT_SEED = `${SEED}:placement`;

/**
 * Deals the pool into `count` equal shares. Inside each stratum (section, skill, difficulty, format) the
 * questions are shuffled by seed and dealt in turn, starting where the last stratum stopped, so every
 * share gets the same mix.
 */
function deal<T extends EngineItem>(pool: readonly T[], count: number): T[][] {
  const strata = new Map<string, T[]>();
  for (const item of pool) {
    const key = `${item.section}|${item.skillId}|${item.difficulty}|${item.format}`;
    strata.set(key, [...(strata.get(key) ?? []), item]);
  }
  const shares: T[][] = Array.from({ length: count }, () => []);
  let next = 0;
  for (const key of [...strata.keys()].sort()) {
    const items = [...strata.get(key)!].sort(
      (a, b) => stableHash(`${SEED}:deal:${a.id}`) - stableHash(`${SEED}:deal:${b.id}`)
    );
    for (const item of items) {
      shares[next].push(item);
      next = (next + 1) % count;
    }
  }
  return shares;
}

export type ModuleReport = {
  size: number;
  trial: number;
  shortfall: number;
  /** Each block's count as dealt (trial questions included), in the module's order. */
  blocks: Record<string, number>;
  /** Slots that took another question because a type was too thin (see Fallback in assemble.ts). */
  fallbacks: { block: string; type: string; from: string }[];
  /** Blocks whose range was lowered because the pool had too few questions for them. */
  shrunk: { block: string; available: number }[];
  difficulty: { target: number[]; got: number[] };
  meanDifficulty: number;
  studentProduced: number;
};

function moduleReport(
  section: Section,
  kind: ModuleKind,
  level: FormLevel,
  panel: SectionPanel
): ModuleReport {
  const part = kind === "module1" ? panel.module1 : kind === "easier" ? panel.easier : panel.harder;
  const shape = MODULE_SHAPE[section];
  const operational = part.slots.filter((slot) => !slot.pretest);
  const got = [0, 0, 0, 0, 0, 0, 0];
  for (const slot of operational) got[Math.max(1, Math.min(7, slot.item.difficulty)) - 1]++;
  return {
    size: part.slots.length,
    trial: part.slots.length - operational.length,
    shortfall: part.shortfall,
    blocks: part.blockCounts,
    fallbacks: part.fallbacks,
    shrunk: part.shrunk,
    difficulty: {
      target: difficultyCounts(difficultyMix(section, kind, level), shape.size - shape.pretest),
      got,
    },
    meanDifficulty:
      Math.round(
        (operational.reduce((sum, slot) => sum + slot.item.difficulty, 0) /
          Math.max(1, operational.length)) *
          100
      ) / 100,
    studentProduced: part.slots.filter((slot) => slot.item.format === "student-produced").length,
  };
}

/**
 * Brings each Math module's typed-answer count inside the measured range (moduleSpec(...).typed, 5 to 7)
 * by swapping a scored question for an unused one of the same skill, difficulty and the other format. Positions stay as they are, so the order holds.
 */
function balanceFormats(panel: SectionPanel, candidates: readonly EngineItem[], used: Set<string>) {
  for (const part of [panel.module1, panel.easier, panel.harder]) {
    const typed = moduleSpec(panel.section, part.kind).typed;
    if (!typed) continue;
    const count = () => part.slots.filter((s) => s.item.format === "student-produced").length;
    for (let guard = 0; guard < 22; guard++) {
      const n = count();
      if (n >= typed.min && n <= typed.max) break;
      const want = n < typed.min ? "student-produced" : "multiple-choice";
      let swapped = false;
      for (const slot of part.slots) {
        if (slot.pretest || slot.item.format === want) continue;
        const swap = candidates.find(
          (c) =>
            c.format === want &&
            c.skillId === slot.item.skillId &&
            c.difficulty === slot.item.difficulty &&
            !used.has(c.family)
        );
        if (!swap) continue;
        used.delete(slot.item.family);
        used.add(swap.family);
        slot.item = swap;
        swapped = true;
        break;
      }
      if (!swapped) break;
    }
  }
}

export type BuiltForm = {
  form: number;
  level: FormLevel;
  sections: SectionPanel[];
  report: Record<string, Record<string, ModuleReport>>;
};

/** The twenty exams' numbers that `build` names; the others are kept as stored (rebuild.ts). */
export function buildForms(pool: readonly EngineItem[], build: readonly number[]): BuiltForm[] {
  const shares = deal(pool, FORMS);
  const used = new Set<string>();
  const forms: BuiltForm[] = [];
  for (let index = 0; index < FORMS; index++) {
    const form = index + 1;
    if (!build.includes(form)) continue;
    const level = LEVELS[index % LEVELS.length];
    const sections = (["reading", "math"] as const).map((section) => {
      const seed = `${SEED}:${form}`;
      const attempt = (items: readonly EngineItem[], families: Set<string>) =>
        assembleSection(items, { section, level, seed, used: families, pretestPool: items });
      // First from the form's own share; if a module comes up short, again with the questions no
      // other share holds yet added in.
      const trial = new Set(used);
      let panel = attempt(shares[index], trial);
      const short = [panel.module1, panel.easier, panel.harder].some((m) => m.shortfall > 0);
      const later = new Set(
        shares.slice(index + 1).flatMap((share) => share.map((item) => item.id))
      );
      const spare = pool.filter((item) => !later.has(item.id));
      let families = trial;
      if (short) {
        families = new Set(used);
        panel = attempt(spare, families);
      }
      balanceFormats(panel, [...shares[index], ...spare], families);
      for (const family of families) used.add(family);
      return panel;
    });
    const report: BuiltForm["report"] = {};
    for (const panel of sections) {
      report[panel.section] = {};
      for (const kind of ["module1", "easier", "harder"] as const)
        report[panel.section][kind] = moduleReport(panel.section, kind, level, panel);
    }
    forms.push({ form, level, sections, report });
  }
  return forms;
}

export function formRows(forms: readonly BuiltForm[]): FormItemRow[] {
  return forms.flatMap((form) =>
    form.sections.flatMap((panel) =>
      (["module1", "easier", "harder"] as const).flatMap((kind) =>
        (kind === "module1"
          ? panel.module1
          : kind === "easier"
            ? panel.easier
            : panel.harder
        ).slots.map((slot, position) => ({
          form: form.form,
          section: panel.section,
          module: kind,
          position,
          question_id: slot.item.id,
          trial: slot.pretest,
        }))
      )
    )
  );
}

/** Each module's blocks the build lowered for a thin pool ("form|section|module" to block ids). */
export function loweredOf(forms: readonly BuiltForm[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const form of forms)
    for (const panel of form.sections)
      for (const part of [panel.module1, panel.easier, panel.harder])
        out.set(
          `${form.form}|${panel.section}|${part.kind}`,
          part.shrunk.map((b) => b.block)
        );
  return out;
}

/**
 * The placement exam from `usable` (questions free of every other exam, rated at least
 * PLACEMENT_LOWEST): the same module shapes and order as the twenty, with the placement difficulty
 * targets (src/lib/exams/placement-assemble.ts). Always "hard" in its stored level.
 */
export function buildPlacementForm(usable: readonly EngineItem[]): BuiltForm {
  const used = new Set<string>();
  const sections = (["reading", "math"] as const).map((section) => {
    const panel = assemblePlacementSection(usable, section, PLACEMENT_SEED, used);
    balanceFormats(panel, usable, used);
    return panel;
  });
  const report: BuiltForm["report"] = {};
  for (const panel of sections) {
    report[panel.section] = {};
    for (const kind of ["module1", "easier", "harder"] as const)
      report[panel.section][kind] = moduleReport(panel.section, kind, "hard", panel);
  }
  return { form: PLACEMENT_FORM, level: "hard", sections, report };
}

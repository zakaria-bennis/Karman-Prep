/*
 * Builds the 20 full-length exams from real bank questions and, with --write, stores them and holds their
 * questions back from practice (overnight build 2026-11-22, Exams stream).
 *
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts               # build and report only
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts --write       # also store and hold
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts --placement   # the placement exam instead
 *   ... --pool <file.json>   reuse a pool saved by an earlier run (report only, never with --write)
 *
 * Rules:
 * - Only questions that pass the same checks practice uses (fetchCatalogQuestionPool + the delivery
 *   seal), original (never generated), with a confirmed answer key, and not hidden by the Bank stream
 *   (a hidden question is no longer live, so the checks drop it; scripts/exams/hidden.json adds any id
 *   listed by hand).
 * - Each form: per section a Module 1 and an easier and a harder Module 2 that follow the measured
 *   order and mix of question types (src/lib/sat-engine/module-blueprint.ts) and difficulty mix
 *   (src/lib/sat-engine/blueprint.ts), 2 unscored trial questions in every module. Forms alternate
 *   standard and hard (founder, 2026-11-12).
 * - The rules in src/lib/exams/rebuild.ts: an exam with a sitting in progress is kept as stored; every
 *   exam not being built (the placement exam when the twenty are built, and the twenty when the
 *   placement exam is) is kept, and the new exams take none of its questions or families; no question
 *   or family twice anywhere; every new module passes the blueprint. Any problem refuses --write.
 * - Fair forms: the pool is dealt into 20 equal shares, stratified by skill, difficulty and answer format,
 *   so Exam 20 is as good as Exam 1. A form whose share runs dry borrows from the questions no form used.
 *
 * Every run reports, before and after, each exam's modules out of order and outside the blueprint, the
 * questions that stay, join and leave each exam, and what happens to each sitting
 * (scripts/exams/out/forms-report.json or placement-report.json; ids and counts only).
 *
 * Writing (--write): first saves a backup of every stored exam, the held questions' pools and the
 * Practice plan's set (scripts/exams/out/backup-forms-<time>.json; restore with restore-forms.ts), then
 * replaces the exams being built in one database step (public.exam_forms_replace, migration
 * 20261206090000), which refuses an exam with a sitting in progress and leaves every question held
 * exactly when an exam holds it ('test' scored, 'tryout' trial, otherwise back to 'practice'). After
 * the twenty change, run scripts/exams/mark-practice-plan.ts --write so the Practice plan's set holds no
 * exam question.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { stableHash } from "@/lib/catalog-practice/picker";
import { assembleSection, type SectionPanel } from "@/lib/sat-engine/assemble";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { PLACEMENT_LOWEST, assemblePlacementSection } from "@/lib/exams/placement-assemble";
import {
  checkModules,
  duplicateProblems,
  formChanges,
  rebuildScope,
  withoutKept,
  type FormItemRow,
  type ModuleCheck,
  type SittingState,
} from "@/lib/exams/rebuild";
import {
  MODULE_SHAPE,
  difficultyCounts,
  difficultyMix,
  type FormLevel,
  type ModuleKind,
} from "@/lib/sat-engine/blueprint";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem, Section } from "@/lib/sat-engine/params";
import { attachTypes, db, loadPool, poolWithMeta, type PoolItem } from "./bank-pool";

const FORMS = 20;
const SEED = "karman-exams-2026-11-22";
const LEVELS: FormLevel[] = ["standard", "hard"];
const OUT = path.join(process.cwd(), "scripts/exams/out");
const args = process.argv.slice(2);
const write = args.includes("--write");
const poolFile = args.includes("--pool") ? args[args.indexOf("--pool") + 1] : null;
/** --placement builds one more exam beside the twenty and leaves them as they are (see placement()). */
const placementOnly = args.includes("--placement");

/**
 * Deals the pool into `count` equal shares. Inside each stratum (section, skill, difficulty, format) the
 * questions are shuffled by seed and dealt in turn, starting where the last stratum stopped, so every
 * share gets the same mix.
 */
function deal(pool: readonly PoolItem[], count: number): PoolItem[][] {
  const strata = new Map<string, PoolItem[]>();
  for (const item of pool) {
    const key = `${item.section}|${item.skillId}|${item.difficulty}|${item.format}`;
    strata.set(key, [...(strata.get(key) ?? []), item]);
  }
  const shares: PoolItem[][] = Array.from({ length: count }, () => []);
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

type ModuleReport = {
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
  const module =
    kind === "module1" ? panel.module1 : kind === "easier" ? panel.easier : panel.harder;
  const shape = MODULE_SHAPE[section];
  const operational = module.slots.filter((slot) => !slot.pretest);
  const got = [0, 0, 0, 0, 0, 0, 0];
  for (const slot of operational) got[Math.max(1, Math.min(7, slot.item.difficulty)) - 1]++;
  return {
    size: module.slots.length,
    trial: module.slots.length - operational.length,
    shortfall: module.shortfall,
    blocks: module.blockCounts,
    fallbacks: module.fallbacks,
    shrunk: module.shrunk,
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
    studentProduced: module.slots.filter((slot) => slot.item.format === "student-produced").length,
  };
}

/**
 * Brings each Math module's typed-answer count inside the measured range (moduleSpec(...).typed, 5 to 7)
 * by swapping a scored question for an unused one of the same skill, difficulty and the other format. Positions stay as they are, so the order holds.
 */
function balanceFormats(panel: SectionPanel, candidates: readonly PoolItem[], used: Set<string>) {
  for (const module of [panel.module1, panel.easier, panel.harder]) {
    const typed = moduleSpec(panel.section, module.kind).typed;
    if (!typed) continue;
    const count = () => module.slots.filter((s) => s.item.format === "student-produced").length;
    for (let guard = 0; guard < 22; guard++) {
      const n = count();
      if (n >= typed.min && n <= typed.max) break;
      const want = n < typed.min ? "student-produced" : "multiple-choice";
      let swapped = false;
      for (const slot of module.slots) {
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

type BuiltForm = {
  form: number;
  level: FormLevel;
  sections: SectionPanel[];
  report: Record<string, Record<string, ModuleReport>>;
};

/** The twenty exams' numbers that `build` names; the others are kept as stored (rebuild.ts). */
function buildForms(pool: readonly PoolItem[], build: readonly number[]): BuiltForm[] {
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

function rows(forms: readonly BuiltForm[]) {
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
function loweredOf(forms: readonly BuiltForm[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const form of forms)
    for (const panel of form.sections)
      for (const module of [panel.module1, panel.easier, panel.harder])
        out.set(
          `${form.form}|${panel.section}|${module.kind}`,
          module.shrunk.map((b) => b.block)
        );
  return out;
}

type Stored = {
  forms: { form: number; level: string; seed: string; report: unknown; built_at: string }[];
  items: FormItemRow[];
  sittings: (SittingState & { id: string; startedAt: string })[];
};

/** The stored exams and every sitting (read only). */
async function readStored(): Promise<Stored> {
  const forms = await all<Stored["forms"][number]>(
    "exam_forms",
    "form, level, seed, report, built_at",
    "form"
  );
  const items = await all<FormItemRow>(
    "exam_form_items",
    "form, section, module, position, question_id, trial",
    "form,section,module,position"
  );
  const sittings = await all<{
    id: string;
    form: number;
    started_at: string;
    completed_at: string | null;
  }>("exam_sittings", "id, form, started_at, completed_at", "started_at");
  return {
    forms,
    items,
    sittings: sittings.map((s) => ({
      id: s.id,
      form: s.form,
      startedAt: s.started_at,
      completedAt: s.completed_at,
    })),
  };
}

/** Counts a founder can read: forms, modules, and how many break each rule. */
function tally(checks: readonly ModuleCheck[]) {
  const reading = checks.filter((c) => c.section === "reading");
  const math = checks.filter((c) => c.section === "math");
  return {
    forms: new Set(checks.map((c) => c.form)).size,
    modules: checks.length,
    readingModules: reading.length,
    readingOutOfOrder: reading.filter((c) => c.outOfOrder > 0).length,
    mathModules: math.length,
    mathOutOfOrder: math.filter((c) => c.outOfOrder > 0).length,
    outsideRange: checks.filter((c) => c.outsideRange.length > 0).length,
    typedOutside: math.filter((c) => c.problems.some((p) => p.endsWith("typed answers"))).length,
    withAnyProblem: checks.filter((c) => c.problems.length > 0).length,
  };
}

/**
 * Checks a rebuild against the rules (src/lib/exams/rebuild.ts) and says what it changes: before and
 * after counts for the `wanted` exams, each exam's questions that stay, join and leave, and each
 * sitting's fate. `problems` refuse --write.
 */
function review(
  stored: Stored,
  wanted: readonly number[],
  scope: ReturnType<typeof rebuildScope>,
  next: readonly FormItemRow[],
  pool: readonly PoolItem[],
  lowered: ReadonlyMap<string, readonly string[]>
) {
  const byId = new Map<string, EngineItem>(pool.map((item) => [item.id, item]));
  const family = new Map(pool.map((item) => [item.id, item.family]));
  const kept = stored.items.filter((row) => scope.keep.includes(row.form));
  const newChecks = checkModules(next, byId, lowered);
  const problems = [
    ...duplicateProblems([...kept, ...next], (id) => family.get(id)),
    ...newChecks.flatMap((c) => c.problems),
  ];
  if (!scope.build.length) problems.push("nothing to build: every exam asked for is in use");
  const before = checkModules(
    stored.items.filter((row) => wanted.includes(row.form)),
    byId
  );
  const after = [
    ...newChecks,
    ...checkModules(
      stored.items.filter(
        (row) => scope.inUse.includes(row.form) && !scope.build.includes(row.form)
      ),
      byId
    ),
  ];
  const sittings = stored.sittings.map((s) => ({
    sitting: s.id,
    exam: s.form,
    inProgress: s.completedAt === null,
    fate:
      s.completedAt === null
        ? scope.inUse.includes(s.form)
          ? "in progress: its exam is kept as stored, and the sitting keeps the questions it started with"
          : "in progress on an exam this run does not touch"
        : scope.build.includes(s.form)
          ? "finished: its result and answers stay; later students get the rebuilt exam"
          : "finished on an exam this run does not touch",
  }));
  return {
    problems,
    before: tally(before),
    after: tally(after),
    changes: formChanges(
      stored.items.filter((row) => wanted.includes(row.form)),
      next,
      scope.build
    ),
    sittings,
  };
}

function printReview(label: string, verdict: ReturnType<typeof review>, inUse: number[]) {
  const { before: b, after: a } = verdict;
  console.log(`\n${label}: before (stored) and after (this build)`);
  console.log(`  exams ${b.forms} -> ${a.forms}; modules ${b.modules} -> ${a.modules}`);
  console.log(
    `  Reading and Writing modules out of order: ${b.readingOutOfOrder} of ${b.readingModules} -> ${a.readingOutOfOrder} of ${a.readingModules}`
  );
  console.log(
    `  Math modules out of order: ${b.mathOutOfOrder} of ${b.mathModules} -> ${a.mathOutOfOrder} of ${a.mathModules}`
  );
  console.log(
    `  modules with a block outside its range: ${b.outsideRange} -> ${a.outsideRange}; Math modules with typed answers outside 5 to 7: ${b.typedOutside} -> ${a.typedOutside}`
  );
  const rebuilt = verdict.changes.filter((c) => c.rebuilt);
  const sum = (k: "stay" | "join" | "leave") => rebuilt.reduce((t, c) => t + c[k], 0);
  console.log(
    `  questions: ${sum("stay")} stay on their exam, ${sum("join")} join, ${sum("leave")} leave (${rebuilt.length} exams rebuilt${inUse.length ? `; kept because a sitting is in progress: ${inUse.join(", ")}` : ""})`
  );
  for (const s of verdict.sittings)
    console.log(`  sitting ${s.sitting} (exam ${s.exam}): ${s.fate}`);
  if (verdict.problems.length)
    console.log(
      `  problems (${verdict.problems.length}):\n    ${verdict.problems.slice(0, 20).join("\n    ")}`
    );
  else console.log("  problems: none");
}

/** Every held question's pool and the Practice plan's set, read only (for the backup). */
async function heldAndPractice() {
  const held: { id: string; pool: string }[] = [];
  const practice: string[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id, pool")
      .in("pool" as never, ["test", "tryout"] as never)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`held questions could not be read: ${error.message}`);
    held.push(...((data ?? []) as unknown as { id: string; pool: string }[]));
    if (!data || data.length < 1000) break;
  }
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id")
      .eq("practice_plan" as never, true as never)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(`the Practice plan's set could not be read: ${error.message}`);
    practice.push(...((data ?? []) as unknown as { id: string }[]).map((row) => row.id));
    if (!data || data.length < 1000) break;
  }
  return { held, practice };
}

/**
 * Saves every stored exam, the held questions' pools and the Practice plan's set before a write, so
 * scripts/exams/restore-forms.ts can put them back exactly.
 */
async function backup(stored: Stored, label: string): Promise<string> {
  const { held, practice } = await heldAndPractice();
  const at = new Date().toISOString();
  const file = path.join(OUT, `backup-forms-${at.replace(/[:.]/g, "-")}.json`);
  writeFileSync(
    file,
    JSON.stringify({
      at,
      note: `Every stored exam, held pools and the Practice plan's set before build-forms.ts ${label}. Restore: scripts/exams/restore-forms.ts <this file> --write`,
      forms: stored.forms,
      items: stored.items,
      pools: held,
      practicePlan: practice,
    })
  );
  console.log(
    `backup: ${file} (${stored.forms.length} exams, ${stored.items.length} questions, ${held.length} held, ${practice.length} in the Practice plan's set)`
  );
  return file;
}

/** Replaces the given exams in one database step (public.exam_forms_replace); refused while in use. */
async function replaceForms(
  forms: { form: number; level: FormLevel; seed: string; report: unknown }[],
  items: readonly FormItemRow[]
) {
  const { data, error } = await db.rpc(
    "exam_forms_replace" as never,
    { p_forms: forms, p_items: items } as never
  );
  if (error) throw new Error(`the exams were not changed: ${error.message}`);
  console.log(`stored: ${JSON.stringify(data)}`);
}

/** Every row of a table, read a thousand at a time (the API returns no more in one go). */
async function all<T>(table: string, columns: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let query = db.from(table as never).select(columns);
    for (const column of order.split(",")) query = query.order(column as never);
    const { data, error } = await query.range(from, from + 999);
    if (error) throw new Error(`${table} could not be read: ${error.message}`);
    out.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < 1000) return out;
  }
}

/**
 * The placement exam (founder, 2026-11-28): one more exam, built like the others (the same modules,
 * sizes, domains and trial questions) but from the hard end of the bank ("a mix of questions from 5,
 * 6, and 7 difficulty", "a little bit harder to challenge students"), and from none that the twenty
 * exams hold, nor their families. Its harder Module 2 sits one level above its easier one; the targets
 * and the rule for level 4 are in src/lib/exams/placement-assemble.ts. It is the Free plan's one exam
 * and the cohort's placement exam. The twenty exams are not touched.
 */
async function placement(eligible: readonly PoolItem[], pool: readonly PoolItem[], stored: Stored) {
  const scope = rebuildScope(stored.items, [PLACEMENT_FORM], stored.sittings);
  const others = stored.items.filter((row) => row.form !== PLACEMENT_FORM);
  const free = withoutKept(eligible, others);
  const usable = free.filter((item) => item.difficulty >= PLACEMENT_LOWEST);
  const atLevel = (n: number) => usable.filter((item) => item.difficulty === n).length;
  console.log(
    `placement: ${others.length} questions are in the other exams; ${free.length} are free; rated 4 to 7: ${[4, 5, 6, 7].map(atLevel).join(" ")}`
  );
  const seed = `${SEED}:placement`;
  const used = new Set<string>();
  const sections = (["reading", "math"] as const).map((section) => {
    const panel = assemblePlacementSection(usable, section, seed, used);
    balanceFormats(panel, usable, used);
    return panel;
  });
  const report: BuiltForm["report"] = {};
  for (const panel of sections) {
    report[panel.section] = {};
    for (const kind of ["module1", "easier", "harder"] as const)
      report[panel.section][kind] = moduleReport(panel.section, kind, "hard", panel);
  }
  const form: BuiltForm = { form: PLACEMENT_FORM, level: "hard", sections, report };
  const items = rows([form]);
  // Built for the report even while the placement exam is in use; the write is refused then.
  const verdict = review(
    stored,
    [PLACEMENT_FORM],
    {
      build: [PLACEMENT_FORM],
      keep: scope.keep.filter((form) => form !== PLACEMENT_FORM),
      inUse: scope.inUse,
    },
    items,
    pool,
    loweredOf([form])
  );
  if (scope.inUse.length)
    verdict.problems.push(`exam ${PLACEMENT_FORM} has a sitting in progress; it stays as stored`);
  const byId = new Map(usable.map((item) => [item.id, item]));
  const ratings = [0, 0, 0, 0, 0, 0, 0];
  for (const row of items) ratings[(byId.get(row.question_id)?.difficulty ?? 1) - 1]++;
  for (const panel of sections)
    for (const kind of ["module1", "easier", "harder"] as const) {
      const r = report[panel.section][kind];
      console.log(
        `  ${panel.section} ${kind}: ${r.size} questions (${r.trial} trial), short ${r.shortfall}, mean ${r.meanDifficulty}, by rating ${r.difficulty.got.join(" ")}, typed ${r.studentProduced}, blocks ${Object.entries(
          r.blocks
        )
          .map(([b, n]) => `${b} ${n}`)
          .join(
            ", "
          )}, fallbacks ${r.fallbacks.length}, thin blocks ${r.shrunk.map((b) => `${b.block} (${b.available} left)`).join(", ") || "none"}`
      );
    }
  console.log(
    `placement: ${items.length} questions; by rating 1 to 7: ${ratings.join(" ")} (${ratings[3]} rated 4)`
  );
  const oldIds = new Set(
    stored.items.filter((r) => r.form === PLACEMENT_FORM).map((r) => r.question_id)
  );
  const newIds = new Set(items.map((row) => row.question_id));
  printReview("placement exam", verdict, scope.inUse);
  writeFileSync(
    path.join(OUT, "placement-report.json"),
    JSON.stringify(
      {
        builtAt: new Date().toISOString(),
        seed,
        problems: verdict.problems,
        before: verdict.before,
        after: verdict.after,
        sittings: verdict.sittings,
        changes: {
          join: [...newIds].filter((id) => !oldIds.has(id)),
          leave: [...oldIds].filter((id) => !newIds.has(id)),
        },
        report,
      },
      null,
      1
    )
  );
  if (!write) return;
  if (verdict.problems.length) throw new Error("refused: the placement exam has problems");
  await backup(stored, "--placement --write");
  await replaceForms([{ form: PLACEMENT_FORM, level: "hard", seed, report }], items);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  if (write && poolFile) throw new Error("--write always reads the bank fresh; drop --pool");
  console.log(poolFile ? `pool from ${poolFile}` : "reading the bank (every skill)…");
  const raw = poolFile
    ? (JSON.parse(readFileSync(poolFile, "utf8")) as Omit<PoolItem, "confirmed" | "original">[])
    : await loadPool();
  if (!poolFile) writeFileSync(path.join(OUT, "pool-cache.json"), JSON.stringify(raw));
  const hiddenFile = path.join(process.cwd(), "scripts/exams/hidden.json");
  const hidden = new Set<string>(
    existsSync(hiddenFile) ? (JSON.parse(readFileSync(hiddenFile, "utf8")) as string[]) : []
  );
  const { pool: untyped } = await poolWithMeta(raw.filter((item) => !hidden.has(item.id)));
  const pool = await attachTypes(untyped);
  const eligible = pool.filter((item) => item.confirmed && item.original);
  console.log(
    `pool: ${raw.length} pass the checks, ${hidden.size} hidden by hand, ${eligible.length} original with a confirmed key`
  );
  const stored = await readStored();
  console.log(
    `stored: ${stored.forms.length} exams, ${stored.items.length} questions, ${stored.sittings.length} sittings (${stored.sittings.filter((s) => !s.completedAt).length} in progress)`
  );

  if (placementOnly) return placement(eligible, pool, stored);

  const wanted = Array.from({ length: FORMS }, (_, i) => i + 1);
  const scope = rebuildScope(stored.items, wanted, stored.sittings);
  const kept = stored.items.filter((row) => scope.keep.includes(row.form));
  const forms = buildForms(withoutKept(eligible, kept), scope.build);
  const next = rows(forms);
  const verdict = review(stored, wanted, scope, next, pool, loweredOf(forms));
  const summary = {
    builtAt: new Date().toISOString(),
    seed: SEED,
    pool: { checked: raw.length, eligible: eligible.length, hidden: hidden.size },
    scope,
    heldQuestions: next.length,
    problems: verdict.problems,
    before: verdict.before,
    after: verdict.after,
    changes: verdict.changes,
    sittings: verdict.sittings,
    forms: forms.map((form) => ({ form: form.form, level: form.level, report: form.report })),
  };
  writeFileSync(path.join(OUT, "forms-report.json"), JSON.stringify(summary, null, 1));
  writeFileSync(path.join(OUT, "forms.json"), JSON.stringify(next));
  console.log(`built ${forms.length} forms, ${next.length} questions held`);
  printReview("the twenty exams", verdict, scope.inUse);
  if (!write) return;
  if (verdict.problems.length) throw new Error("refused: the forms have problems");
  await backup(stored, "--write");
  await replaceForms(
    forms.map((form) => ({
      form: form.form,
      level: form.level,
      seed: `${SEED}:${form.form}`,
      report: form.report,
    })),
    next
  );
  console.log(
    "next: npx tsx --env-file=.env.local scripts/exams/mark-practice-plan.ts --write (the Practice plan's set must hold no exam question)"
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

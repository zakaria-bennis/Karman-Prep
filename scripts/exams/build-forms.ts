/*
 * Builds the 20 full-length exams from real bank questions and, with --write, stores them and holds their
 * questions back from practice (overnight build 2026-11-22, Exams stream).
 *
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts               # build and report only
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts --write       # also store and hold
 *   ... --write-via-cli   the same write, the swap through `supabase db query -f` (live: its API stops
 *                         a call after 8 s); SUPABASE_WORKDIR names the linked checkout
 *   npx tsx --env-file=.env.local scripts/exams/build-forms.ts --placement   # the placement exam instead
 *   ... --pool <file.json>   reuse a pool saved by an earlier run (report only, never with --write)
 *   ... --math-only   rebuild only the Math modules of the twenty; every Reading and Writing module
 *                     stays exactly as stored (founder, 2026-12-19: "Fix Math only")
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
 * 20261206090000), which refuses an exam with a sitting in progress, holds the new exams' questions
 * ('test' scored, 'tryout' trial) and sends back to 'practice' only the questions it took out. It first
 * checks that the questions held today are exactly the stored exams' questions, and stops if not. Then
 * it runs scripts/exams/mark-practice-plan.ts --write itself, so the Practice plan's set never holds an
 * exam question or sits short; the run ends "done" only when that has finished too.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import {
  FORMS,
  PLACEMENT_SEED,
  SEED,
  buildForms,
  buildPlacementForm,
  formRows,
  loweredOf,
} from "@/lib/exams/build-twenty";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
import { PLACEMENT_LOWEST } from "@/lib/exams/placement-assemble";
import {
  checkModules,
  duplicateProblems,
  formChanges,
  rebuildScope,
  withoutKept,
  type FormItemRow,
  type ModuleCheck,
} from "@/lib/exams/rebuild";
import type { EngineItem, Section } from "@/lib/sat-engine/params";
import { attachTypes, familiesOf, loadPool, poolWithMeta, type PoolItem } from "./bank-pool";
import { commit, readStored, reportHeld, type Stored } from "./forms-store";

const OUT = path.join(process.cwd(), "scripts/exams/out");
const args = process.argv.slice(2);
/** --write-via-cli: the same write, the swap through the Supabase CLI (no 8-second limit; live). */
const viaCli = args.includes("--write-via-cli");
const write = args.includes("--write") || viaCli;
const poolFile = args.includes("--pool") ? args[args.indexOf("--pool") + 1] : null;
/** --placement builds one more exam beside the twenty and leaves them as they are (see placement()). */
const placementOnly = args.includes("--placement");
/** --math-only keeps the stored Reading and Writing modules of the twenty and replaces only Math. */
const mathOnly = args.includes("--math-only");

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
    // Per exam, for the founder's table: modules out of the real order before and after.
    byExam: wanted.map((form) => {
      const count = (checks: readonly ModuleCheck[], section: Section) =>
        checks.filter((c) => c.form === form && c.section === section && c.outOfOrder > 0).length;
      return {
        form,
        readingOutOfOrder: [count(before, "reading"), count(after, "reading")],
        mathOutOfOrder: [count(before, "math"), count(after, "math")],
      };
    }),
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
  const free = withoutKept(eligible, others, await familiesOf(others.map((r) => r.question_id)));
  const usable = free.filter((item) => item.difficulty >= PLACEMENT_LOWEST);
  const atLevel = (n: number) => usable.filter((item) => item.difficulty === n).length;
  console.log(
    `placement: ${others.length} questions are in the other exams; ${free.length} are free; rated 4 to 7: ${[4, 5, 6, 7].map(atLevel).join(" ")}`
  );
  const form = buildPlacementForm(usable);
  const { sections, report } = form;
  const seed = PLACEMENT_SEED;
  const items = formRows([form]);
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
  await reportHeld(stored);
  writeFileSync(
    path.join(OUT, "placement-report.json"),
    JSON.stringify(
      {
        builtAt: new Date().toISOString(),
        seed,
        problems: verdict.problems,
        before: verdict.before,
        after: verdict.after,
        byExam: verdict.byExam,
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
  await commit(
    stored,
    "--placement --write",
    [{ form: PLACEMENT_FORM, level: "hard", seed, report }],
    items,
    viaCli ? "cli" : "api"
  );
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  if (mathOnly && placementOnly) throw new Error("--math-only is for the twenty, not --placement");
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
  const keptFamilies = await familiesOf(kept.map((row) => row.question_id));
  const forms = buildForms(withoutKept(eligible, kept, keptFamilies), scope.build);
  const built = formRows(forms);
  // Math only: each rebuilt exam keeps its stored Reading and Writing rows, and their stored report
  const storedReading = stored.items.filter(
    (row) => scope.build.includes(row.form) && row.section === "reading"
  );
  const next = mathOnly
    ? [...storedReading, ...built.filter((row) => row.section === "math")]
    : built;
  const lowered = loweredOf(forms);
  if (mathOnly)
    for (const key of [...lowered.keys()]) if (!key.includes("|math|")) lowered.delete(key);
  const reportOf = (form: (typeof forms)[number]) => {
    if (!mathOnly) return form.report;
    const kept = stored.forms.find((f) => f.form === form.form)?.report as
      | (typeof forms)[number]["report"]
      | undefined;
    return { ...form.report, reading: kept?.reading ?? form.report.reading };
  };
  const verdict = review(stored, wanted, scope, next, pool, lowered);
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
    byExam: verdict.byExam,
    sittings: verdict.sittings,
    mathOnly,
    forms: forms.map((form) => ({ form: form.form, level: form.level, report: reportOf(form) })),
  };
  writeFileSync(path.join(OUT, "forms-report.json"), JSON.stringify(summary, null, 1));
  writeFileSync(path.join(OUT, "forms.json"), JSON.stringify(next));
  console.log(`built ${forms.length} forms, ${next.length} questions held`);
  printReview("the twenty exams", verdict, scope.inUse);
  await reportHeld(stored);
  if (!write) return;
  if (verdict.problems.length) throw new Error("refused: the forms have problems");
  await commit(
    stored,
    mathOnly ? "--math-only --write" : "--write",
    forms.map((form) => ({
      form: form.form,
      level: form.level,
      seed: `${SEED}:${form.form}`,
      report: reportOf(form),
    })),
    next,
    viaCli ? "cli" : "api"
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

#!/usr/bin/env tsx
/*
 * Load generation-v2 questions (made from real skeletons, then passed by the three graders) into the
 * question bank, HIDDEN. Founder, 2026-12-02: "If it's able to pass all three, they can go live without
 * me having to read them ... [generated questions] by default turned off until I actually turn them on
 * myself." So every row goes in as origin 'generated', pool 'practice', import_status 'needs_review'
 * (is_live false), and nothing here ever turns one on. The founder turns them on in the admin tools.
 *
 *   # dry run (the default): builds every row, checks it, writes a report, writes nothing to the bank
 *   npx tsx scripts/generator/load-v2.ts --target production --dir <work>/v2 --batch v2-2026-12-02 [--skills a,b]
 *   # apply: needs the sha256 the dry run printed, so it writes exactly what the dry run showed
 *   npx tsx scripts/generator/load-v2.ts --target production --dir <work>/v2 --batch v2-2026-12-02 --apply <sha>
 *   # undo a batch (dry run unless --apply-remove)
 *   npx tsx scripts/generator/load-v2.ts --target production --remove-batch v2-2026-12-02 [--apply-remove]
 *   # backfill variant_family on rows loaded before it existed (dry run; --apply-backfill <sha>)
 *   npx tsx scripts/generator/load-v2.ts --target production --backfill-family --skills a,b --label <name>
 *   # remove single rows by stable id (dry run by default; backup first; --apply-remove <sha> of the dry
 *   # run); refuses any row that is live or not origin generated
 *   npx tsx scripts/generator/load-v2.ts --target production --remove-ids <id,id,...> --label <name> [--apply-remove <sha>]
 *   # mark every stored row that passed all the graders release_tier 'graded' and lift its hold
 *   # (mark-graded.ts; dry run by default; --apply-mark <sha>)
 *   npx tsx scripts/generator/load-v2.ts --target production --mark-graded --label <name> [--apply-mark <sha>]
 *
 * Input (outside the repo, it holds question text): <dir>/<skill>/grades/grades.jsonl, the graders'
 * verdicts; only items with kept = true and three stored verdicts load. Each item's row stores the
 * verdicts (three, plus CHOICES for pure math), its real source id and, for a number variant, its
 * variant family in generator.checks.
 * Items whose stable id is already stored are skipped (listed in the report), so a later batch carries
 * only new rows. Before writing it backs up the batch and the current counts to <backup-root>/<batch>/.
 * It refuses on: a duplicate fingerprint, a key not among the choices, a missing verdict,
 * a figure the app cannot draw, or a source that is not an original in pool practice tagged with the same skill (source-pool.ts). After writing it reads every row back and refuses (deleting the
 * batch) unless each is generated, practice, and NOT live. Each row is sealed and given its evidence
 * and 72-skill binding as the generator loader does; the student-pool gate is run on a turned-on copy
 * so the report says whether each would be admitted once the founder turns it on.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { parseFigureSpec } from "@/lib/figures/engine/spec";
import { HIDE } from "@/lib/generator/persist";
import {
  batchManifestSha,
  placeOf,
  evidenceFor,
  fingerprint,
  rowsFor,
  sealOf,
  type StorableQuestion,
} from "@/lib/generator/store";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { markGraded, storedV2Rows } from "./mark-graded";
import { CHANGES, type Change } from "./frame-check";
import { hasRawHtml } from "./raw-html";
import { readSources, sourceCatalogOf, sourcePoolProblem, sourceSkillProblem } from "./source-pool";

const BACKUP_ROOT = "/Users/zakariabennis/Karman-Prep-wt/generator-backups";
// every skill folder in --dir that holds grades/grades.jsonl
const skillsIn = (dir: string) =>
  readdirSync(dir)
    .filter((d) => existsSync(join(dir, d, "grades", "grades.jsonl")))
    .sort();

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const arg = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};

function readEnv(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

function client(target: string): SupabaseClient {
  if (target !== "production") throw new Error("--target production is the only target");
  // --env <file>: the env file with the service key (default: .env.local in the current folder)
  const env = readEnv(arg("env", join(process.cwd(), ".env.local"))!);
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase URL or service key missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const rd = (f: string) =>
  existsSync(f)
    ? readFileSync(f, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];

type Grade = {
  slot: string;
  file: string;
  level: number;
  source: string | null;
  similarity: { verdict: string; closest?: string; closest_id?: string };
  identifiability: { verdict: string };
  difficulty: { verdict: string; intended: number; leveler: number | null };
  /** pure-math skills only (founder, 2026-12-02): the fourth grader, on the answer set */
  choices?: { verdict: string } | null;
  /** a number variant's family (its real source), so the player never serves two of one family */
  variant_family?: string | null;
  /** figure items only (orchestrator, 2026-12-02): the FIGURE grader, and the render check */
  figure?: { verdict: string } | null;
  render?: { verdict: string; png_sha?: string } | null;
  kept: boolean;
};

type Item = {
  slot: string;
  source?: string;
  difficulty_level: number;
  answer_format: "multiple_choice" | "numeric_entry";
  question_text: string;
  figure_table_data: { header_row?: string[]; rows: string[][] } | null;
  /** a drawn figure: the source's figure_spec varied to the new numbers (figure-gate.ts) */
  figure_spec?: unknown;
  choices: { letter: "A" | "B" | "C" | "D"; text: string }[];
  correct_answer: string;
  solution?: string;
  /** a structure-changed question (frame-check.ts): the real whose ask and data form it takes */
  frame_from?: string;
  change?: string;
};

/** The first accepted form of a typed key ("13/27 or .4814 or .4815" is stored as "13/27"), as the
 *  bank stores real typed keys; the student-answer grader accepts equivalent decimals. */
const typedKey = (k: string) => k.split(/\s+or\s+/)[0].trim();

function toStorable(skill: string, it: Item, g: Grade, batch: string): StorableQuestion {
  const problems: string[] = [];
  if (!g.kept) problems.push("not kept by the graders");
  for (const v of [g.similarity.verdict, g.identifiability.verdict, g.difficulty.verdict])
    if (!v || v === "ungraded") problems.push("a verdict is missing");
  if (g.choices && g.choices.verdict !== "pass")
    problems.push("the choices grader did not pass it");
  if (g.similarity.verdict === "number-variant" && !g.choices)
    problems.push("a number variant needs a choices verdict");
  // every row built on a real stem carries its family (number variants and setting-skill variants
  // alike, orchestrator 2026-12-02), so the player keeps siblings apart and the cap can count them;
  // only a row the similarity grader called "new" goes without
  // a structure-changed row keeps its source's family even when graded "new" (frame-check.ts), so the
  // player keeps it away from its source; it must not be a near-copy or a number variant
  const structure = !!it.frame_from;
  if (structure) {
    if (!it.source) problems.push("a structure-changed row needs its source");
    if (!CHANGES.includes(it.change as Change))
      problems.push(`change must be one of ${CHANGES.join(", ")}`);
    if (!["new", "variant"].includes(g.similarity.verdict))
      problems.push("a structure-changed row must be graded new or variant");
    if (it.figure_spec != null || it.figure_table_data)
      problems.push("a structure-changed row has a figure");
  }
  const family =
    it.source && (structure || g.similarity.verdict !== "new")
      ? (g.variant_family ?? `vf:${it.source}`)
      : null;
  if (family && family !== `vf:${it.source}`)
    problems.push(`its family ${family} does not match its source`);
  // raw HTML copied from a source (orchestrator, 2026-12-02: a copied <i>xy</i> reached a dry run)
  const texts = [it.question_text, ...it.choices.map((c) => c.text), it.solution ?? ""];
  if (texts.some(hasRawHtml)) problems.push("raw HTML tag in the text, a choice or the solution");
  const mc = it.answer_format === "multiple_choice";
  if (mc && (it.choices.length !== 4 || !it.choices.some((c) => c.letter === it.correct_answer)))
    problems.push("multiple choice needs four choices and a key among them");
  if (!mc && it.choices.length) problems.push("a typed answer has choices");
  // a drawn figure needs the FIGURE grader's pass and a render pass, and must parse in the engine
  let figure: StorableQuestion["figure"] = null;
  if (it.figure_spec != null) {
    const parsed = parseFigureSpec(it.figure_spec);
    if (!parsed.ok) problems.push("its figure does not parse in the figure engine");
    else figure = parsed.spec;
    if (g.figure?.verdict !== "pass") problems.push("a figure needs a FIGURE grader pass");
    if (g.render?.verdict !== "pass" || !g.render.png_sha)
      problems.push("a figure needs a render check pass with its png sha");
    if (it.figure_table_data) problems.push("both a table and a drawn figure");
  }
  if (problems.length) throw new Error(`${skill} ${it.slot}: ${problems.join("; ")}`);
  const hash = createHash("sha256").update(it.question_text).digest("hex").slice(0, 8);
  return {
    stableId: `v2:${skill}:${it.slot}:${hash}`,
    kind: "math-v2",
    skill72: skill,
    template: `v2:${skill}:${it.source ?? "new-design"}`,
    seed: it.slot,
    format: mc ? "mc" : "spr",
    questionText: it.question_text,
    figure,
    choices: it.choices.map((c) => ({
      letter: c.letter,
      text: c.text,
      correct: c.letter === it.correct_answer,
    })),
    key: mc ? it.correct_answer : typedKey(it.correct_answer),
    explanation: it.solution ?? "",
    hint: "",
    difficulty: it.difficulty_level,
    checks: {
      batch,
      source_id: it.source ?? null,
      variant_family: family,
      ...(structure ? { frame_from: it.frame_from, change: it.change } : {}),
      graders: {
        similarity: g.similarity,
        identifiability: g.identifiability.verdict,
        difficulty: g.difficulty,
        ...(g.choices ? { choices: g.choices.verdict } : {}),
        ...(figure ? { figure: g.figure!.verdict } : {}),
      },
      ...(figure ? { render: { verdict: g.render!.verdict, png_sha: g.render!.png_sha } } : {}),
    },
  };
}

/** Remove single hidden generated rows by stable id: dry run, then --apply-remove <sha>. */
async function removeIds(db: SupabaseClient, list: string[], label: string) {
  const { data, error } = await db
    .from("quiz_questions")
    .select("*, answer_choices(*)")
    .eq("origin", "generated")
    .in("generator->>stable_id", list);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Record<string, unknown>[];
  const sid = (r: Record<string, unknown>) =>
    (r.generator as { stable_id?: string } | null)?.stable_id ?? "";
  const missing = list.filter((id) => !rows.some((r) => sid(r) === id));
  if (missing.length) throw new Error(`not stored as generated rows: ${missing.join(", ")}`);
  const live = rows.filter((r) => r.is_live !== false || r.origin !== "generated");
  if (live.length) throw new Error(`refusing: live or not generated: ${live.map(sid).join(", ")}`);
  const plan = JSON.stringify(
    {
      label,
      rows: rows
        .map((r) => ({ id: r.id, stable_id: sid(r) }))
        .sort((a, b) => (a.stable_id < b.stable_id ? -1 : 1)),
    },
    null,
    1
  );
  const sha = createHash("sha256").update(plan).digest("hex");
  const out = join(BACKUP_ROOT, `remove-${label}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "remove-dry-run.json"), plan);
  console.log(
    `remove ${rows.length} rows (all generated, hidden); report ${join(out, "remove-dry-run.json")} sha256 ${sha}`
  );
  if (!arg("apply-remove")) return console.log("dry run: nothing removed");
  if (arg("apply-remove") !== sha)
    throw new Error("--apply-remove sha does not match this dry run; refusing");
  const ids = rows.map((r) => r.id as string);
  const ev = await db.from("answer_key_entries").select("*").in("question_id", ids);
  const sk = await db.from("question_skills72").select("*").in("question_id", ids);
  if (ev.error || sk.error) throw new Error("backup read failed; nothing removed");
  writeFileSync(
    join(out, "backup-before-remove.json"),
    JSON.stringify({ rows, answer_key_entries: ev.data, question_skills72: sk.data }, null, 1)
  );
  const r = await db
    .from("quiz_questions")
    .delete()
    .in("id", ids)
    .eq("origin", "generated")
    .eq("is_live", false);
  if (r.error) throw new Error(r.error.message);
  const left = await db.from("quiz_questions").select("id").in("id", ids);
  if (left.error) throw new Error(left.error.message);
  console.log(
    `removed ${ids.length - (left.data?.length ?? 0)} of ${ids.length}; backup in ${out}`
  );
}

type Checks = {
  variant_family?: string | null;
  frame_from?: string | null;
  graders?: { similarity?: { verdict?: string } };
};
/** Cap key: number variants count per family per level; a structure-changed row counts per family on
 *  its own (at most 1, apart from the number-variant cap; frame-check.ts); any other variant counts
 *  per family. */
const capKey = (fam: string, verdict: string | undefined, level: number, frame?: string | null) =>
  frame ? `sc|${fam}` : verdict === "number-variant" ? `nv|${fam}|${level}` : `v|${fam}`;
const CAP = (k: string) => (k.startsWith("nv|") ? 3 : k.startsWith("sc|") ? 1 : 2);

/** Backfill variant_family = vf:<checks.source_id> on hidden generated v2 rows of the given skills that
 *  were loaded before the field existed. Dry run, then --apply-backfill <sha>; backup first; reads back. */
async function backfillFamily(db: SupabaseClient, skills: string[], label: string) {
  const rows: { id: string; generator: Record<string, unknown> }[] = [];
  // the hidden generated set is small; JSON filters on the whole table time out, so filter here
  // every v2 row is loaded as needs_review; that filter keeps the read small (the bare origin and
  // is_live filter times out over the older generated rows). Page through: one select returns at
  // most 1,000 rows
  const data: { id: string; generator: unknown }[] = [];
  for (let from = 0; ; from += 1000) {
    const page = await db
      .from("quiz_questions")
      .select("id, generator")
      .eq("origin", "generated")
      .eq("is_live", false)
      .eq("import_status", "needs_review")
      .order("id")
      .range(from, from + 999);
    if (page.error) throw new Error(page.error.message);
    data.push(...(page.data ?? []));
    if ((page.data ?? []).length < 1000) break;
  }
  for (const r of data) {
    const g = r.generator as {
      kind?: string;
      skill72?: string;
      checks?: { variant_family?: string; source_id?: string };
    };
    if (g?.kind !== "math-v2" || !skills.includes(String(g.skill72))) continue;
    // a row the similarity grader called "new" shares no frame with its source: it gets no family
    const verdict = (g.checks as { graders?: { similarity?: { verdict?: string } } } | undefined)
      ?.graders?.similarity?.verdict;
    if (g.checks && !g.checks.variant_family && g.checks.source_id && verdict !== "new")
      rows.push(r as (typeof rows)[number]);
  }
  const sid = (r: (typeof rows)[number]) =>
    String((r.generator as { stable_id?: string }).stable_id);
  const src = (r: (typeof rows)[number]) =>
    String((r.generator as { checks: { source_id: string } }).checks.source_id);
  const plan = JSON.stringify(
    {
      label,
      rows: rows
        .map((r) => ({ id: r.id, stable_id: sid(r), variant_family: `vf:${src(r)}` }))
        .sort((a, b) => (a.stable_id < b.stable_id ? -1 : 1)),
    },
    null,
    1
  );
  const sha = createHash("sha256").update(plan).digest("hex");
  const out = join(BACKUP_ROOT, `backfill-${label}`);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "backfill-dry-run.json"), plan);
  console.log(
    `backfill ${rows.length} rows; report ${join(out, "backfill-dry-run.json")} sha256 ${sha}`
  );
  if (!arg("apply-backfill")) return console.log("dry run: nothing changed");
  if (arg("apply-backfill") !== sha)
    throw new Error("--apply-backfill sha does not match this dry run; refusing");
  writeFileSync(join(out, "backup-before-backfill.json"), JSON.stringify(rows, null, 1));
  for (const r of rows) {
    const g = r.generator as { checks: Record<string, unknown> };
    const next = { ...g, checks: { ...g.checks, variant_family: `vf:${src(r)}` } };
    const u = await db
      .from("quiz_questions")
      .update({ generator: next })
      .eq("id", r.id)
      .eq("origin", "generated")
      .eq("is_live", false);
    if (u.error) throw new Error(`${sid(r)}: ${u.error.message}`);
  }
  const back = await db
    .from("quiz_questions")
    .select("id, generator")
    .in(
      "id",
      rows.map((r) => r.id)
    );
  if (back.error) throw new Error(back.error.message);
  const ok = (back.data ?? []).filter(
    (r) => (r.generator as { checks?: { variant_family?: string } }).checks?.variant_family
  ).length;
  console.log(`backfilled ${ok} of ${rows.length}; backup in ${out}`);
}

async function main() {
  const db = client(arg("target", "")!);
  if (flag("backfill-family")) {
    const skills = arg("skills")
      ?.split(",")
      .map((x) => x.trim());
    const label = arg("label");
    if (!skills?.length || !label) throw new Error("--backfill-family needs --skills and --label");
    return backfillFamily(db, skills, label);
  }
  if (flag("mark-graded")) {
    const label = arg("label");
    if (!label) throw new Error("--mark-graded needs --label");
    return markGraded(db, BACKUP_ROOT, label, arg("apply-mark"));
  }
  const removeList = arg("remove-ids");
  if (removeList) {
    const label = arg("label");
    if (!label) throw new Error("--label is required with --remove-ids");
    return removeIds(
      db,
      removeList
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      label
    );
  }
  const removing = arg("remove-batch");
  if (removing) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id")
      .eq("origin", "generated")
      .eq("generator->>batch", removing);
    if (error) throw new Error(error.message);
    console.log(`batch ${removing}: ${data!.length} rows`);
    if (!flag("apply-remove")) return console.log("dry run: nothing removed");
    const ids = data!.map((r) => r.id);
    for (let i = 0; i < ids.length; i += 100) {
      const r = await db
        .from("quiz_questions")
        .delete()
        .in("id", ids.slice(i, i + 100));
      if (r.error) throw new Error(r.error.message);
    }
    return console.log(`removed ${ids.length}`);
  }
  const dir = arg("dir");
  const batch = arg("batch");
  if (!dir || !batch) throw new Error("--dir and --batch are required");
  // 1. Kept items, with their three verdicts
  const plan: { skill: string; q: StorableQuestion; table: Item["figure_table_data"] }[] = [];
  // --skills a,b: only these skill folders (two sessions share one work folder; each loads its own)
  const only = arg("skills")
    ?.split(",")
    .map((x) => x.trim());
  for (const skill of skillsIn(dir).filter((d) => !only || only.includes(d))) {
    const grades = rd(join(dir, skill, "grades", "grades.jsonl")) as Grade[];
    for (const g of grades.filter((x) => x.kept)) {
      const it = (rd(join(dir, skill, g.file)) as Item[]).find((x) => x.slot === g.slot);
      if (!it) throw new Error(`${skill} ${g.slot}: not found in ${g.file}`);
      plan.push({ skill, q: toStorable(skill, it, g, batch), table: it.figure_table_data });
    }
  }
  // 2. Skip items already stored (an earlier batch loaded them), then refuse duplicates in the batch
  const stored = new Set<string>();
  const all = plan.map((p) => p.q.stableId);
  for (let i = 0; i < all.length; i += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("generator")
      .eq("origin", "generated")
      .in("generator->>stable_id", all.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) stored.add((r.generator as { stable_id: string }).stable_id);
  }
  const skipped = plan.filter((p) => stored.has(p.q.stableId)).map((p) => p.q.stableId);
  for (let i = plan.length - 1; i >= 0; i--) if (stored.has(plan[i].q.stableId)) plan.splice(i, 1);
  if (!plan.length) return console.log(`nothing new to load (${skipped.length} already stored)`);
  // Practice-pool sources only (orchestrator, 2026-12-03): never a variant of an exam (test) or
  // tryout real. Rows graded "new" carry no source and pass.
  const srcId = (p: (typeof plan)[number]) =>
    (p.q.checks as { source_id?: string | null }).source_id ?? null;
  const frameOf = (p: (typeof plan)[number]) =>
    (p.q.checks as { frame_from?: string | null }).frame_from ?? null;
  const srcs = await readSources(db, [
    ...plan.map((p) => srcId(p) ?? ""),
    ...plan.map((p) => frameOf(p) ?? ""),
  ]);
  // and the source must carry the skill this row is bound to in question_skills72 (orchestrator,
  // 2026-12-03)
  const badSrc = plan
    .map((p) => {
      const id = srcId(p);
      const why = id
        ? [sourcePoolProblem(id, srcs.get(id)), sourceSkillProblem(p.skill, id, srcs.get(id))]
        : [];
      // a structure-changed row's frame donor obeys the same rules as its source (frame-check.ts)
      const frame = frameOf(p);
      if (frame)
        why.push(
          ...[
            sourcePoolProblem(frame, srcs.get(frame)),
            sourceSkillProblem(p.skill, frame, srcs.get(frame)),
          ].map((w) => w && `frame_from: ${w}`)
        );
      return { p, why: [...new Set(why.filter(Boolean))].join("; ") };
    })
    .filter((x) => x.why);
  if (badSrc.length)
    throw new Error(
      `refusing: ${badSrc.length} rows whose source is not an original practice-pool question of the same skill: ${badSrc.map((x) => `${x.p.q.stableId} (${x.why})`).join(", ")}`
    );
  // File each stem-based row under its SOURCE's catalog skill (its evidence tag, else skill_id), so serving
  // puts it in the same sets as its source (orchestrator, 2026-12-04). Rows graded "new" have no
  // source and keep the bridge's first catalog skill (placementFor), as does a row whose source is
  // filed under no catalog skill.
  for (const p of plan) {
    const id = srcId(p);
    const filed = id ? sourceCatalogOf(srcs.get(id)) : null;
    if (!filed) continue;
    p.q.catalogSkillId = filed;
    try {
      placeOf(p.q);
    } catch (e) {
      throw new Error(`refusing: ${p.q.stableId}: ${(e as Error).message}`);
    }
  }
  // Cross-batch cap (orchestrator, 2026-12-02), counting rows already stored (any batch, either
  // session) plus this batch: at most 3 number variants of one real stem per level (pure math), and
  // at most 2 other rows of one real stem at any level (setting skills' variants).
  const famOf = (p: (typeof plan)[number]) =>
    (p.q.checks as { variant_family?: string | null }).variant_family ?? null;
  const fams = [...new Set(plan.map(famOf).filter((f): f is string => !!f))];
  const famCount = new Map<string, number>();
  // Every stored v2 row, held or marked graded (storedV2Rows pages both partial indexes), counted in
  // code: a JSON filter on variant_family times out on the bank (2026-12-02).
  const famSet = new Set(fams);
  for (const r of fams.length ? await storedV2Rows(db) : []) {
    const c = (r.generator as { checks?: Checks }).checks;
    if (!c?.variant_family || !famSet.has(c.variant_family)) continue;
    const k = capKey(
      c.variant_family,
      c.graders?.similarity?.verdict,
      r.difficulty_level,
      c.frame_from
    );
    famCount.set(k, (famCount.get(k) ?? 0) + 1);
  }
  for (const p of plan) {
    const f = famOf(p);
    if (!f) continue;
    const c = p.q.checks as Checks;
    const k = capKey(f, c.graders?.similarity?.verdict, p.q.difficulty, c.frame_from);
    famCount.set(k, (famCount.get(k) ?? 0) + 1);
  }
  const over = [...famCount].filter(([k, n]) => n > CAP(k));
  if (over.length)
    throw new Error(
      `refusing: over the cap (3 number variants of one stem per level, 2 other variants of one stem, 1 structure-changed per stem): ${over.map(([k, n]) => `${k} (${n})`).join(", ")}`
    );
  const seenFp = new Set<string>();
  for (const p of plan) {
    const fp = fingerprint(p.q);
    if (seenFp.has(fp)) throw new Error(`duplicate inside the batch: ${p.q.stableId}`);
    seenFp.add(fp);
  }
  const manifest = batchManifestSha(
    batch,
    plan.map((p) => p.q)
  );
  const report = plan.map((p) => ({
    stable_id: p.q.stableId,
    skill72: p.skill,
    level: p.q.difficulty,
    format: p.q.format,
    table: !!p.table,
    source_id: (p.q.checks as { source_id: string | null }).source_id,
    similarity: (p.q.checks as { graders: { similarity: { verdict: string } } }).graders.similarity
      .verdict,
    variant_family: (p.q.checks as { variant_family?: string | null }).variant_family ?? null,
  }));
  const reportJson = JSON.stringify(
    { batch, manifest, rows: report, skipped_already_stored: skipped },
    null,
    1
  );
  const sha = createHash("sha256").update(reportJson).digest("hex");
  const out = join(BACKUP_ROOT, batch);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "dry-run.json"), reportJson);
  const by: Record<string, number> = {};
  for (const r of report) by[r.skill72] = (by[r.skill72] || 0) + 1;
  console.log(
    `batch ${batch}: ${plan.length} questions ${JSON.stringify(by)}; skipped ${skipped.length} already stored`
  );
  console.log(`report ${join(out, "dry-run.json")} sha256 ${sha}`);
  if (!arg("apply")) return console.log("dry run: nothing written");
  if (arg("apply") !== sha) throw new Error("--apply sha does not match this dry run; refusing");
  // 3. Backup: the batch (with text, outside the repo) and the counts now
  const before = await db
    .from("quiz_questions")
    .select("id", { count: "exact", head: true })
    .eq("origin", "generated");
  writeFileSync(
    join(out, "backup-before.json"),
    JSON.stringify({ generated_rows_before: before.count, plan }, null, 1)
  );
  // 4. Write, hidden from the first insert
  const pend = plan.map((p) => ({
    ...p,
    ids: { question: randomUUID(), choices: p.q.choices.map(() => randomUUID()) },
  }));
  const rows = pend.map((p) => {
    const r = rowsFor(p.q, batch, p.ids);
    Object.assign(r.question, HIDE);
    if (p.table) {
      r.question.figure_kind = "table";
      r.question.figure_table_data = {
        header_row: p.table.header_row ?? null,
        rows: p.table.rows,
      };
      r.question.figure_spec = null;
    }
    return r;
  });
  const qids = pend.map((p) => p.ids.question);
  const undo = async () => {
    for (let i = 0; i < qids.length; i += 100)
      await db
        .from("quiz_questions")
        .delete()
        .in("id", qids.slice(i, i + 100));
  };
  try {
    let r = await db.from("quiz_questions").insert(rows.map((x) => x.question));
    if (r.error) throw new Error(`quiz_questions: ${r.error.message}`);
    const choices = rows.flatMap((x) => x.choices);
    if (choices.length) {
      r = await db.from("answer_choices").insert(choices);
      if (r.error) throw new Error(`answer_choices: ${r.error.message}`);
    }
    const back = await db.from("quiz_questions").select("*, answer_choices(*)").in("id", qids);
    if (back.error || !back.data) throw new Error(`read back: ${back.error?.message}`);
    const byId = new Map((back.data as QuizQuestionWithChoices[]).map((row) => [row.id, row]));
    const bad = qids.filter((id) => {
      const row = byId.get(id) as unknown as Record<string, unknown> | undefined;
      return !row || row.origin !== "generated" || row.pool !== "practice" || row.is_live !== false;
    });
    if (bad.length)
      throw new Error(`${bad.length} rows did not read back generated, practice and hidden`);
    const evidence = pend.map((p) => ({
      id: randomUUID(),
      question_id: p.ids.question,
      raw_model_response: evidenceFor(p.q, batch, manifest, sealOf(byId.get(p.ids.question)!)),
      review_required: false,
      manual_correction_present: false,
    }));
    r = await db.from("answer_key_entries").insert(evidence);
    if (r.error) throw new Error(`answer_key_entries: ${r.error.message}`);
    r = await db.from("question_skills72").insert(rows.map((x) => x.binding));
    if (r.error) throw new Error(`question_skills72: ${r.error.message}`);
    // Would the student-pool gate admit each once turned on? Checked on a copy; nothing is turned on.
    const gate = evidence.map((e) => {
      const row = byId.get(e.question_id)!;
      const on = { ...row, import_status: "ok", publish_status: "publish_ready", is_live: true };
      try {
        buildCatalogDeliverySnapshot(on as QuizQuestionWithChoices, e.raw_model_response);
        return { id: e.question_id, gate: "would admit" };
      } catch (err) {
        return { id: e.question_id, gate: `would refuse: ${(err as Error).message}` };
      }
    });
    writeFileSync(join(out, "applied.json"), JSON.stringify({ batch, ids: qids, gate }, null, 1));
    const refused = gate.filter((g) => g.gate !== "would admit").length;
    console.log(
      `written ${qids.length}, all hidden; gate once turned on: ${qids.length - refused} admit, ${refused} refuse`
    );
  } catch (error) {
    await undo();
    throw error;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

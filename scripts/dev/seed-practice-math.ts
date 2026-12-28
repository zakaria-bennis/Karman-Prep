/*
 * Dev fixtures: a small Math bank a fresh local or CI database can practice from (Endless, skill
 * sets, the Daily 10). Run by `npm run seed:dev` on a local database only; refuses any other host.
 *
 * Until 2026-12-02 a fresh database had no admitted Math, and those modes leaned on questions made
 * on demand. The graded release turned that off (generate_on_demand, src/lib/generator/switch.ts)
 * and only lets graded generated questions through the gate, so CI needs ordinary questions.
 *
 * The questions are built by the Math item models (invented numbers, never a real SAT question)
 * and stored as ordinary rows: origin 'original', source_pdf 'dev-fixture', practice pool, in the
 * Practice plan's set, with the evidence row and Library skill binding every practice pool reads. Fixed
 * ids in the 0de00000-…-8001/8002 namespaces, so a second run replaces the first:
 *   delete from quiz_questions where source_pdf = 'dev-fixture';
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { assertLocalDatabase } from "@/lib/dev/local-database";
import { buildItem, isItem } from "@/lib/generator/math/core/build";
import type { MathItem } from "@/lib/generator/math/core/types";
import { templatesFor } from "@/lib/generator/math/registry";
import {
  batchManifestSha,
  evidenceFor,
  fromMathItem,
  rowsFor,
  sealOf,
  type StorableQuestion,
} from "@/lib/generator/store";
import type { QuizQuestionWithChoices } from "@/types/quiz";

/** Four Math skills, ten questions each, levels 1 to 6: enough for a skill set of eight and an
 *  Endless run, small enough to seed in a second. */
export const FIXTURE_SKILLS = [
  "m-solving-linear-equations",
  "m-number-of-solutions",
  "m-slope-and-rate-of-change",
  "m-linear-functions",
] as const;
export const PER_SKILL = 10;
const BATCH = "dev-fixture-math";

/** A fixed uuid in the dev-fixture namespace: block 8001 questions, 8002 choices, 8003 evidence. */
export const fixtureId = (block: number, n: number) =>
  `0de00000-0000-4000-${block}-${String(n).padStart(12, "0")}`;

/** The first built item of each wanted level for one skill, from fixed seeds: the same every run. */
export function buildSkill(skillId: string, count = PER_SKILL): MathItem[] {
  const templates = templatesFor(skillId);
  const out: MathItem[] = [];
  const seen = new Set<string>();
  for (let seed = 1; seed < 4000 && out.length < count; seed++) {
    const template = templates[seed % templates.length];
    if (!template) break;
    const built = buildItem(template, seed);
    if (!isItem(built) || built.difficulty > 6) continue;
    if (seen.has(built.stem)) continue;
    seen.add(built.stem);
    out.push(built);
  }
  return out;
}

/** The rows for one fixture question: ordinary (not generated) rows a practice pool admits. */
export function fixtureRows(q: StorableQuestion, n: number) {
  const ids = {
    question: fixtureId(8001, n),
    choices: q.choices.map((_, i) => fixtureId(8002, n * 4 + i)),
  };
  const rows = rowsFor(q, BATCH, ids);
  const question = {
    ...rows.question,
    id: ids.question,
    origin: "original",
    generator: null,
    variant_group_id: null,
    source_pdf: "dev-fixture",
    content_hash: `dev-fixture-math-${n}`,
    practice_plan: true,
    explanation_text: `Dev fixture explanation. Not a real SAT question. ${q.explanation}`,
  };
  // built by a Math item model, so "generator" (no classifiers); the reason says it is a fixture
  const binding = { ...rows.binding, reason: "Dev fixture: invented, built by a Math item model." };
  return { question, choices: rows.choices, binding };
}

function env(): { url: string; key: string } {
  try {
    for (const line of readFileSync(resolve(process.cwd(), ".env.local"), "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && process.env[m[1]] === undefined)
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // already exported (CI)
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  if (!url || !key)
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  // never production: 127.0.0.1, localhost, ::1, the Docker host or *.localhost only
  assertLocalDatabase(url);
  return { url, key };
}

async function must<T extends { error: { message: string } | null }>(
  what: string,
  p: PromiseLike<T>
) {
  const r = await p;
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r;
}

export async function seedPracticeMath(db: SupabaseClient): Promise<number> {
  // marked in the text too, so a fixture is never mistaken for a real question on screen
  const questions = FIXTURE_SKILLS.flatMap((s) =>
    buildSkill(s).map((item) => {
      const q = fromMathItem(item);
      return { ...q, questionText: `DEV FIXTURE (invented). ${q.questionText}` };
    })
  );
  const manifest = batchManifestSha(BATCH, questions);
  const rows = questions.map((q, i) => ({ q, ...fixtureRows(q, i + 1) }));
  const ids = rows.map((r) => r.question.id);
  // replace any earlier run of this seed (its own fixed ids only)
  await must("clear evidence", db.from("answer_key_entries").delete().in("question_id", ids));
  await must("clear bindings", db.from("question_skills72").delete().in("question_id", ids));
  await must("clear questions", db.from("quiz_questions").delete().in("id", ids));
  await must("questions", db.from("quiz_questions").insert(rows.map((r) => r.question)));
  await must("choices", db.from("answer_choices").insert(rows.flatMap((r) => r.choices)));
  const back = await must(
    "read back",
    db.from("quiz_questions").select("*, answer_choices(*)").in("id", ids)
  );
  const byId = new Map(((back.data ?? []) as QuizQuestionWithChoices[]).map((r) => [r.id, r]));
  const evidence = rows.map((r, i) => {
    const row = byId.get(r.question.id);
    if (!row) throw new Error(`question ${r.question.id} did not read back`);
    const raw = {
      ...evidenceFor(r.q, BATCH, manifest, sealOf(row)),
      origin: "dev-fixture",
    };
    buildCatalogDeliverySnapshot(row, raw); // the gate every practice pool uses; throws if refused
    return {
      id: fixtureId(8003, i + 1),
      question_id: row.id,
      raw_model_response: raw,
      review_required: false,
      manual_correction_present: false,
    };
  });
  await must("evidence", db.from("answer_key_entries").insert(evidence));
  await must("bindings", db.from("question_skills72").insert(rows.map((r) => r.binding)));
  return rows.length;
}

const { url, key } = env();
seedPracticeMath(createClient(url, key, { auth: { persistSession: false } }))
  .then((n) =>
    console.log(`  ✓ ${n} dev-fixture Math questions seeded in ${FIXTURE_SKILLS.length} skills`)
  )
  .catch((error) => {
    console.error(`  ✗ dev-fixture Math: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  });

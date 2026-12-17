/*
 * Dev fixtures: one whole placement exam (form 99) that a fresh local or CI database can open and take
 * to its end, so the exam has end-to-end coverage. Run by `npm run seed:dev` on a local database only;
 * refuses any other host (assertLocalDatabase).
 *
 * The exam is built the way the real one is: buildPlacementForm (src/lib/exams/build-twenty.ts) picks
 * from a pool of invented questions and lays every module out in the real SAT's order and mix of
 * question types, with the 2 unscored trial questions never in a module's first or last two places.
 * The pool holds, for every Reading and Writing type in the module blueprint, a few questions at each
 * rating the placement exam draws on, and Math questions from the Math item models (invented
 * numbers). Every question says it is invented in its own text. Only the questions the exam uses are
 * stored, in the held-back pool ('test'), as real exam questions are, so no practice pool sees them.
 * Fixed ids in the 0de00000-…-8004/8005 namespaces.
 *
 * Idempotent: an exam 99 already holding these questions is left as it is (a sitting may point at
 * them); an exam 99 built from anything else is never touched.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertLocalDatabase } from "@/lib/dev/local-database";
import { buildPlacementForm, formRows } from "@/lib/exams/build-twenty";
import type { FormItemRow } from "@/lib/exams/rebuild";
import { buildItem, isItem } from "@/lib/generator/math/core/build";
import { MATH_TEMPLATES } from "@/lib/generator/math/registry";
import { placementFor } from "@/lib/generator/placement";
import { fromMathItem, rowsFor, type StorableQuestion } from "@/lib/generator/store";
import { moduleSpec } from "@/lib/sat-engine/module-blueprint";
import type { EngineItem } from "@/lib/sat-engine/params";
import { skill72 } from "@/lib/skills/ids72";

export const EXAM_FORM = 99;
const BATCH = "dev-fixture-exam";
/** The ratings the placement exam draws on (placement-assemble.ts: 4 only as a fallback). */
const RATINGS = [4, 5, 6, 7] as const;
/** Invented questions for each Reading and Writing type at each rating. */
const PER_TYPE = 3;
/** Math items to try: enough that every domain has questions at every rating the exam asks for. */
const MATH_SEEDS = 6_000;

export const examFixtureId = (block: number, n: number) =>
  `0de00000-0000-4000-${block}-${String(n).padStart(12, "0")}`;

/** Every Reading and Writing type the module blueprint places, each once. */
function readingTypes(): string[] {
  const types = new Set<string>();
  for (const kind of ["module1", "easier", "harder"] as const)
    for (const block of moduleSpec("reading", kind).blocks)
      for (const type of block.types ?? []) types.add(type.id);
  return [...types];
}

/** Invented Reading and Writing questions: every type at every rating, choice A right. */
export function examReading(): StorableQuestion[] {
  const out: StorableQuestion[] = [];
  for (const type of readingTypes())
    for (const rating of RATINGS)
      for (let copy = 1; copy <= PER_TYPE; copy++) {
        const n = out.length + 1;
        const name = skill72(type)?.name ?? type;
        out.push({
          stableId: `rw:${BATCH}:${n}`,
          kind: "rw-helper",
          skill72: type,
          template: BATCH,
          seed: n,
          format: "mc",
          questionText:
            `DEV FIXTURE (invented). Practice item ${n} for "${name}". A gardener plants ${copy + 3} ` +
            `rows of beans and notes that the rows nearest the fence grow fastest. Which choice best ` +
            `matches the note?`,
          figure: null,
          choices: [
            { letter: "A", text: "Rows near the fence grow fastest.", correct: true },
            { letter: "B", text: "The gardener planted no beans.", correct: false },
            { letter: "C", text: "Every row grows at the same speed.", correct: false },
            { letter: "D", text: "The fence was built after planting.", correct: false },
          ],
          key: "A",
          explanation: "Dev fixture. The note says the rows nearest the fence grow fastest.",
          hint: "Dev fixture.",
          difficulty: rating,
          checks: ["dev-fixture"],
        });
      }
  return out;
}

/** Math items from fixed seeds across every template, one per distinct stem, rated 4 or above. */
export function examMath(): StorableQuestion[] {
  const out: StorableQuestion[] = [];
  const seen = new Set<string>();
  for (let seed = 1; seed <= MATH_SEEDS; seed++) {
    const template = MATH_TEMPLATES[seed % MATH_TEMPLATES.length];
    const built = buildItem(template, seed);
    if (!isItem(built) || built.difficulty < RATINGS[0] || seen.has(built.stem)) continue;
    seen.add(built.stem);
    const q = fromMathItem(built);
    out.push({ ...q, questionText: `DEV FIXTURE (invented). ${q.questionText}` });
  }
  return out;
}

/** The pool the exam is built from, each with the id it would be stored under. */
export function examPool(): { id: string; question: StorableQuestion; engine: EngineItem }[] {
  return [...examReading(), ...examMath()].map((question, i) => {
    const id = examFixtureId(8004, i + 1);
    const place = placementFor(question.skill72);
    return {
      id,
      question,
      engine: {
        id,
        section: place.subject === "math" ? "math" : "reading",
        domainId: place.domainId,
        skillId: place.catalogSkillId,
        type: question.skill72,
        difficulty: question.difficulty,
        format: question.format === "mc" ? "multiple-choice" : "student-produced",
        family: id,
      },
    };
  });
}

/** The whole exam as the real build lays it out, and the rows to store for the questions it uses. */
export function examRows() {
  const pool = examPool();
  const built = buildPlacementForm(pool.map((p) => p.engine));
  const items: FormItemRow[] = formRows([{ ...built, form: EXAM_FORM }]);
  const used = new Set(items.map((i) => i.question_id));
  const questions: Record<string, unknown>[] = [];
  const choices: Record<string, unknown>[] = [];
  pool.forEach(({ id, question: q }, i) => {
    if (!used.has(id)) return;
    const ids = {
      question: id,
      choices: q.choices.map((_, c) => examFixtureId(8005, (i + 1) * 4 + c)),
    };
    const rows = rowsFor(q, BATCH, ids);
    questions.push({
      ...rows.question,
      origin: "original",
      generator: null,
      variant_group_id: null,
      source_pdf: "dev-fixture",
      content_hash: `${BATCH}-${i + 1}`,
      pool: "test",
      practice_plan: false,
      explanation_text: `Dev fixture explanation. Not a real SAT question. ${q.explanation}`,
    });
    choices.push(...rows.choices);
  });
  return { built, pool, questions, choices, items };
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

export async function seedExam(db: SupabaseClient): Promise<string> {
  const form = await must(
    "read form",
    db.from("exam_forms").select("seed").eq("form", EXAM_FORM).maybeSingle()
  );
  const seed = (form.data as { seed: string } | null)?.seed;
  if (seed === BATCH) return "already there";
  if (seed) return `exam ${EXAM_FORM} exists (not a fixture): left alone`;
  const { built, questions, choices, items } = examRows();
  await must("questions", db.from("quiz_questions").upsert(questions));
  await must("choices", db.from("answer_choices").upsert(choices));
  await must(
    "form",
    db.from("exam_forms").insert({ form: EXAM_FORM, level: built.level, seed: BATCH })
  );
  await must("items", db.from("exam_form_items").insert(items));
  return `${questions.length} invented questions in exam ${EXAM_FORM}`;
}

const isMain = process.argv[1]?.endsWith("seed-exam.ts");
if (isMain) {
  const { url, key } = env();
  seedExam(createClient(url, key, { auth: { persistSession: false } }))
    .then((said) => console.log(`  ✓ dev-fixture exam: ${said}`))
    .catch((error) => {
      console.error(`  ✗ dev-fixture exam: ${error instanceof Error ? error.message : error}`);
      process.exit(1);
    });
}

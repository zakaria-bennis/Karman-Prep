/*
 * Dev fixtures: one whole full-length exam (form 99, the placement exam) that a fresh local or CI
 * database can open, so the exam has end-to-end coverage. Run by `npm run seed:dev` on a local
 * database only; refuses any other host (assertLocalDatabase).
 *
 * An exam starts only with every module whole (service.ts startExam): Reading and Writing modules of
 * 27 and Math modules of 22, each section with a Module 1, an easier and a harder Module 2, so 147
 * distinct questions, two trial items in each module. Every one is invented and says so in its text:
 * Math is built by the Math item models (invented numbers), Reading and Writing is a fixed invented
 * stem. Stored in the held-back pool ('test'), as real exam questions are, so no practice pool sees
 * them. Fixed ids in the 0de00000-…-8004/8005 namespaces.
 *
 * Idempotent: an exam 99 already holding these questions is left as it is (a sitting may point at
 * them); an exam 99 built from anything else is never touched.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { assertLocalDatabase } from "@/lib/dev/local-database";
import { buildItem, isItem } from "@/lib/generator/math/core/build";
import { MATH_TEMPLATES } from "@/lib/generator/math/registry";
import { fromMathItem, rowsFor, type StorableQuestion } from "@/lib/generator/store";

export const EXAM_FORM = 99;
export const RW_SIZE = 27;
export const MATH_SIZE = 22;
const KINDS = ["module1", "easier", "harder"] as const;
const BATCH = "dev-fixture-exam";
/** Reading and Writing skills the invented stems are bound to, in turn. */
const RW_SKILLS = ["rw-main-idea", "rw-key-details", "rw-evidence-from-a-text"] as const;

export const examFixtureId = (block: number, n: number) =>
  `0de00000-0000-4000-${block}-${String(n).padStart(12, "0")}`;

/** 66 Math items from fixed seeds, one per distinct stem, across every template in turn. */
export function examMath(count = MATH_SIZE * 3): StorableQuestion[] {
  const out: StorableQuestion[] = [];
  const seen = new Set<string>();
  for (let seed = 1; seed < 20_000 && out.length < count; seed++) {
    const template = MATH_TEMPLATES[seed % MATH_TEMPLATES.length];
    const built = buildItem(template, seed);
    if (!isItem(built) || seen.has(built.stem)) continue;
    seen.add(built.stem);
    const q = fromMathItem(built);
    out.push({ ...q, questionText: `DEV FIXTURE (invented). ${q.questionText}` });
  }
  if (out.length < count) throw new Error(`only ${out.length} Math items could be built`);
  return out;
}

/** 81 invented Reading and Writing questions: a fixed stem, choice A right. */
export function examReading(count = RW_SIZE * 3): StorableQuestion[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return {
      stableId: `rw:${BATCH}:${n}`,
      kind: "rw-helper" as const,
      skill72: RW_SKILLS[i % RW_SKILLS.length],
      template: BATCH,
      seed: n,
      format: "mc" as const,
      questionText:
        `DEV FIXTURE (invented). A gardener plants ${n} rows of beans and notes that the rows ` +
        `nearest the fence grow fastest. Which choice best states the main idea of the note?`,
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
      difficulty: 1 + (i % 6),
      checks: ["dev-fixture"],
    };
  });
}

/** The question, choice and form-item rows for the whole exam. */
export function examRows() {
  const sections = [
    { section: "reading" as const, size: RW_SIZE, questions: examReading() },
    { section: "math" as const, size: MATH_SIZE, questions: examMath() },
  ];
  const questions: Record<string, unknown>[] = [];
  const choices: Record<string, unknown>[] = [];
  const items: Record<string, unknown>[] = [];
  let n = 0;
  for (const { section, size, questions: qs } of sections)
    qs.forEach((q, i) => {
      n++;
      const ids = {
        question: examFixtureId(8004, n),
        choices: q.choices.map((_, c) => examFixtureId(8005, n * 4 + c)),
      };
      const rows = rowsFor(q, BATCH, ids);
      questions.push({
        ...rows.question,
        origin: "original",
        generator: null,
        variant_group_id: null,
        source_pdf: "dev-fixture",
        content_hash: `${BATCH}-${n}`,
        pool: "test",
        practice_plan: false,
        explanation_text: `Dev fixture explanation. Not a real SAT question. ${q.explanation}`,
      });
      choices.push(...rows.choices);
      const position = i % size;
      items.push({
        form: EXAM_FORM,
        section,
        module: KINDS[Math.floor(i / size)],
        position,
        question_id: ids.question,
        trial: position < 2,
      });
    });
  return { questions, choices, items };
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
  const { questions, choices, items } = examRows();
  const form = await must(
    "read form",
    db.from("exam_forms").select("seed").eq("form", EXAM_FORM).maybeSingle()
  );
  const seed = (form.data as { seed: string } | null)?.seed;
  if (seed === BATCH) return "already there";
  if (seed) return `exam ${EXAM_FORM} exists (not a fixture): left alone`;
  await must("questions", db.from("quiz_questions").upsert(questions));
  await must("choices", db.from("answer_choices").upsert(choices));
  await must(
    "form",
    db.from("exam_forms").insert({ form: EXAM_FORM, level: "standard", seed: BATCH })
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

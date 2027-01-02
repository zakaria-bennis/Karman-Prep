import { createClient } from "@supabase/supabase-js";
import { isLocalDatabaseUrl } from "@/lib/dev/local-database";
import { placementFor, type Placement } from "@/lib/generator/placement";
import {
  batchManifestSha,
  evidenceFor,
  rowsFor,
  sealOf,
  type StorableQuestion,
} from "@/lib/generator/store";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { QuizQuestionWithChoices } from "@/types/quiz";

// The Daily 10 is five skills of each section, and never a short ten (daily-ten-bank.ts, ShortDailyBankError). The
// seed holds practice questions in two skills, both Math, so on a fresh database there is no Daily 10 to open. These are
// invented questions for it, put in for one test and taken out after it, so no other test counts them.

const BATCH = "dev-fixture-daily";
/** Skills of each section: one more than a ten needs. */
const SKILLS = 6;
const uuid = (block: number, n: number) =>
  `0de00000-0000-4000-${block}-${String(n).padStart(12, "0")}`;

const bridged = (id: string) => {
  try {
    return placementFor(id);
  } catch {
    return null; // a Library skill with no place in the catalog
  }
};
/** One Library skill in each of the first `SKILLS` skills of the catalog, for each section. */
function places(): Placement[] {
  const found = new Map<string, Placement>();
  for (const { id } of SKILLS72) {
    const place = bridged(id);
    if (!place) continue;
    const many = [...found.values()].filter((p) => p.subject === place.subject).length;
    if (many < SKILLS && !found.has(place.catalogSkillId)) found.set(place.catalogSkillId, place);
  }
  return [...found.values()];
}

const LETTERS = ["A", "B", "C", "D"] as const;
const invented = (place: Placement, n: number): StorableQuestion => {
  const right = n % 4;
  const math = place.subject === "math";
  return {
    stableId: `gen:${BATCH}:${n}`,
    kind: "math-template",
    skill72: place.skill72,
    template: `${BATCH}-${n}`,
    seed: n,
    format: "mc",
    questionText: math
      ? `DEV FIXTURE (invented). What is the value of ${n} + ${n + 1}?`
      : `DEV FIXTURE (invented). Box ${n} holds a red ball. Box ${n + 1} is empty.\n\nWhich choice says what box ${n} holds?`,
    figure: null,
    choices: LETTERS.map((letter, i) => ({
      letter,
      text: math
        ? String(2 * n + 1 + i - right)
        : ["a red ball", "a blue ball", "a green ball", "a white ball"][(i - right + 4) % 4],
      correct: i === right,
    })),
    key: LETTERS[right],
    explanation: "Dev fixture explanation. Not a real SAT question.",
    hint: "Dev fixture hint.",
    difficulty: 2 + (n % 3),
    checks: [],
  };
};

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!isLocalDatabaseUrl(url)) throw new Error("these tests write to a local test database only");
  return createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
    auth: { persistSession: false },
  });
}
async function must<T extends { error: { message: string } | null }>(
  what: string,
  p: PromiseLike<T>
) {
  const r = await p;
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r;
}

/** Puts the questions in, and gives back how to take them out with what was answered to them. */
export async function addDailyBank(): Promise<() => Promise<void>> {
  const base = db();
  const questions = places().map((place, i) => invented(place, i + 1));
  const ids = questions.map((_, i) => uuid(8101, i + 1));
  const clear = async () => {
    await must("answers", base.from("quiz_run_responses").delete().in("question_id", ids));
    await must("questions", base.from("quiz_questions").delete().in("id", ids));
  };
  await clear();
  const rows = questions.map((q, i) => {
    const choices = q.choices.map((_, c) => uuid(8102, (i + 1) * 4 + c));
    const made = rowsFor(q, BATCH, { question: ids[i], choices });
    // an ordinary question, as the seed's own are (scripts/dev/seed-practice-math.ts)
    return {
      ...made,
      question: {
        ...made.question,
        origin: "original",
        generator: null,
        variant_group_id: null,
        source_pdf: "dev-fixture",
        content_hash: `${BATCH}-${i + 1}`,
        practice_plan: true,
      },
    };
  });
  try {
    await must("questions", base.from("quiz_questions").insert(rows.map((r) => r.question)));
    await must("choices", base.from("answer_choices").insert(rows.flatMap((r) => r.choices)));
    const back = await must(
      "read back",
      base.from("quiz_questions").select("*, answer_choices(*)").in("id", ids)
    );
    const manifest = batchManifestSha(BATCH, questions);
    const byId = new Map(((back.data ?? []) as QuizQuestionWithChoices[]).map((r) => [r.id, r]));
    const evidence = questions.map((q, i) => ({
      id: uuid(8103, i + 1),
      question_id: ids[i],
      raw_model_response: {
        ...evidenceFor(q, BATCH, manifest, sealOf(byId.get(ids[i])!)),
        origin: "dev-fixture",
      },
      review_required: false,
      manual_correction_present: false,
    }));
    await must("evidence", base.from("answer_key_entries").insert(evidence));
    await must("skills", base.from("question_skills72").insert(rows.map((r) => r.binding)));
  } catch (error) {
    await clear();
    throw error;
  }
  return clear;
}

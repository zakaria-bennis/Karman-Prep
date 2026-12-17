/*
 * Read only. Checks that every live typed-answer question can be answered in the typed-answer box (5
 * characters, 6 with a minus: src/lib/quiz/answer-box.ts) and that what is typed grades correct with
 * the real grading code (evaluateQuizAnswer, the same rule practice and exams use).
 *
 *   npx tsx --env-file=.env.local scripts/exams/typed-keys-fit.ts
 *
 * For each key it tries the forms a student would type: the key as written (a leading 0 dropped), the
 * fraction in lowest terms, the exact decimal, and the decimal cut or rounded to fill the box. Prints
 * counts and the ids of any question that cannot be answered; never a key or any question text.
 */
import { cleanAnswer, answerLimit } from "@/lib/quiz/answer-box";
import { parseNumericAnswer } from "@/lib/numeric-answer";
import { evaluateQuizAnswer } from "@/lib/quiz-session";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { db } from "./bank-pool";

type Row = {
  id: string;
  correct_answer: string | null;
  numeric_tolerance: number | null;
  pool: string;
  origin: string;
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const dropZero = (t: string) => t.replace(/^(-?)0\./, "$1.").replace(/^\+/, "");

/** What a student might type for `key`, shortest first. */
function entries(key: string): string[] {
  const out = new Set<string>([dropZero(key.trim())]);
  const value = parseNumericAnswer(key);
  if (value === null) return [...out];
  const fraction = /^\s*([+-]?)(\d+)\s*\/\s*([+-]?)(\d+)\s*$/.exec(key);
  if (fraction) {
    const [top, bottom] = [Number(fraction[2]), Number(fraction[4])];
    const g = gcd(top, bottom) || 1;
    const negative = (fraction[1] === "-") !== (fraction[3] === "-");
    out.add(`${negative ? "-" : ""}${top / g}/${bottom / g}`);
  }
  out.add(dropZero(String(value)));
  const limit = value < 0 ? 6 : 5;
  const whole = Math.trunc(Math.abs(value));
  const head = `${value < 0 ? "-" : ""}${whole === 0 ? "" : whole}`;
  const places = limit - head.length - 1;
  if (places > 0) {
    const scale = 10 ** places;
    const frac = Math.abs(value) - whole;
    for (const digits of [Math.floor(frac * scale + 1e-9), Math.round(frac * scale)])
      if (digits < scale) out.add(`${head}.${String(digits).padStart(places, "0")}`);
  }
  if (head.length <= limit) out.add(head || "0");
  return [...out].sort((a, b) => a.length - b.length);
}

async function main() {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id, correct_answer, numeric_tolerance, pool, origin")
      .eq("answer_format", "numeric_entry")
      .eq("is_live", true)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) break;
  }
  const tally = new Map<string, number>();
  const cannot: string[] = [];
  for (const row of rows) {
    const question = {
      answer_format: "numeric_entry",
      correct_answer: row.correct_answer ?? "",
      numeric_tolerance: row.numeric_tolerance,
    } as QuizQuestionWithChoices;
    const typed = entries(row.correct_answer ?? "").find(
      (e) => e.length <= answerLimit(e) && cleanAnswer(e) === e && evaluateQuizAnswer(e, question)
    );
    const kind = !typed
      ? "cannot"
      : typed === dropZero((row.correct_answer ?? "").trim())
        ? "as written"
        : parseNumericAnswer(typed) === parseNumericAnswer(row.correct_answer ?? "")
          ? "another exact form"
          : "shortened decimal";
    tally.set(kind, (tally.get(kind) ?? 0) + 1);
    if (!typed) cannot.push(row.id);
  }
  console.log(`live typed-answer questions: ${rows.length}`);
  for (const [kind, n] of [...tally].sort()) console.log(`  ${kind}: ${n}`);
  console.log(
    `cannot be answered in the box: ${cannot.length}${cannot.length ? ` (${cannot.join(" ")})` : ""}`
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

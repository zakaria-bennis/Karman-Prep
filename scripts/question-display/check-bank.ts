#!/usr/bin/env tsx
/**
 * Checks how every live question looks against the display standard
 * (docs/design/question-display-standard.md; the rules are in src/lib/question-bank/display-check.ts).
 * Read only: it changes no question.
 *
 *   npx tsx --env-file=.env.local scripts/question-display/check-bank.ts [--save <file.jsonl>] [--words]
 *
 *   --save   also writes the questions, one JSON object a line, for screen-check.mjs. Keep the file
 *            outside the repository: the repository is public.
 *   --words  prints what was found in each question. Without it only ids and codes are printed, so a
 *            public log never shows a question's words.
 *
 * Exits 1 when a question has a fault that would stop it from being published (isBlocking).
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  isBlocking,
  questionDisplayProblems,
  type CheckedQuestion,
} from "../../src/lib/question-bank/display-check";

const COLUMNS =
  "id,subject,answer_format,question_type,question_text,passage_intro,passage,passage_a,passage_b," +
  "figure_kind,figure_table_data,figure_chart_data,figure_geometry_data,figure_spec,image_url," +
  "figure_svg,answer_choices(letter,choice_text,choice_table_data,choice_figure_spec)";
const PAGE = 500;
/** The fewest questions a page is cut down to before a timeout fails the check. */
const SMALLEST_PAGE = 25;

/** How many questions to ask for next, after the database gave up on a page of `size` (a statement
 *  timeout): half as many, or null when the page is already as small as it gets. One slow page on
 *  2026-12-25 failed the whole nightly check with no question at fault. */
function smallerPage(size: number, message: string): number | null {
  if (!/timeout/i.test(message) || size <= SMALLEST_PAGE) return null;
  return Math.max(SMALLEST_PAGE, Math.ceil(size / 2));
}

async function liveQuestions(): Promise<CheckedQuestion[]> {
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
  const out: CheckedQuestion[] = [];
  let size = PAGE;
  for (let last = ""; ; ) {
    let q = db
      .from("quiz_questions")
      .select(COLUMNS)
      .eq("is_live", true)
      .is("archived_at", null)
      .order("id")
      .limit(size);
    if (last) q = q.gt("id", last);
    const { data, error } = await q;
    if (error) {
      // a page the database timed out on is asked for again in smaller pieces, from the same place
      const smaller = smallerPage(size, error.message);
      if (smaller === null) throw new Error(`quiz_questions: ${error.message}`);
      size = smaller;
      continue;
    }
    const rows = data as unknown as CheckedQuestion[];
    out.push(...rows);
    if (rows.length < size) return out;
    last = rows[rows.length - 1].id;
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const words = args.includes("--words");
  const save = args.includes("--save") ? args[args.indexOf("--save") + 1] : null;
  if (save && resolve(save).startsWith(process.cwd() + "/"))
    throw new Error("--save must name a file outside the repository");
  const questions = await liveQuestions();
  // An empty or half-read bank must never pass as a clean one.
  if (questions.length < 1000) throw new Error(`only ${questions.length} live questions read`);
  if (save) writeFileSync(save, questions.map((q) => JSON.stringify(q)).join("\n") + "\n");

  const counts = new Map<string, Set<string>>();
  let blocked = 0;
  for (const q of questions) {
    const problems = questionDisplayProblems(q);
    const stops = problems.filter(isBlocking);
    for (const p of problems) {
      const key = `${isBlocking(p) ? "FAULT" : "note "} ${p.code}`;
      if (!counts.has(key)) counts.set(key, new Set());
      counts.get(key)!.add(q.id);
    }
    if (!stops.length) continue;
    blocked++;
    console.log(`${q.id}  ${[...new Set(stops.map((p) => p.code))].join(", ")}`);
    if (words) for (const p of stops) console.log(`    ${p.detail}`);
  }
  console.log(`\n${questions.length} live questions checked`);
  for (const [key, ids] of [...counts].sort()) console.log(`${key}: ${ids.size}`);
  console.log(`${blocked} with a fault that would stop publishing`);
  if (blocked) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 2;
});

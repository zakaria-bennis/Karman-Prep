#!/usr/bin/env tsx
/**
 * Reads every live question's figures (question and answer choices) and checks each shaded region
 * against its own inequalities (src/lib/figures/engine/region-check.ts): the shading on the right
 * side, every boundary on its inequality's line, and, where the question says the region shows an
 * inequality's solutions, a strict inequality's edge dashed and any other solid. Also lists every
 * live question whose words mention a shaded region or an inequality's graph but whose figure has
 * no shading. Read-only.
 *
 *   npx tsx --env-file=.env.local scripts/figures/check-regions.ts
 *
 * Exits 1 when any problem is found.
 */
import { createClient } from "@supabase/supabase-js";
import { checkRegions } from "../../src/lib/figures/engine/region-check";
import { parseFigureSpecs } from "../../src/lib/figures/engine/spec";

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  }
);

type Row = { id: string; question_text: string; figure_spec: unknown; figure_kind: string | null };

async function all<T>(table: string, columns: string, live: boolean): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db
      .from(table)
      .select(columns)
      .order("id")
      .range(from, from + 999);
    if (live) q = q.eq("is_live", true).is("archived_at", null);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...(data as T[]));
    if (data.length < 1000) return out;
  }
}

const SOLUTIONS =
  /shaded region[^.?]*(solutions?|satisf)|solution set[^.?]*shaded|shaded[^.?]*solutions?/i;
// "The point (2, 5) is graphed in the xy-plane" and "the solution set to 3x − 8y > 24" with no
// picture are how the SAT words a question that shows none, so only a region said to be shown counts.
const MENTIONS =
  /shaded region|(solution set|inequalit)[^?]*\b(shown|in the figure|graph below)\b|\bshown\b[^?]*(solution set|inequalit)/i;
async function main() {
  const questions = await all<Row>(
    "quiz_questions",
    "id,question_text,figure_spec,figure_kind",
    true
  );
  const live = new Map(questions.map((q) => [q.id, q]));
  const choices = (
    await all<{ question_id: string; letter: string; choice_figure_spec: unknown }>(
      "answer_choices",
      "question_id,letter,choice_figure_spec",
      false
    )
  ).filter((c) => c.choice_figure_spec != null && live.has(c.question_id));

  let regions = 0;
  const problems: string[] = [];
  const check = (where: string, raw: unknown, text: string) => {
    const parsed = parseFigureSpecs(raw);
    if (!parsed.ok) return false;
    let shaded = false;
    for (const spec of parsed.specs) {
      if (spec.type !== "plane" || !spec.parts.some((p) => p.kind === "region")) continue;
      shaded = true;
      regions++;
      for (const p of checkRegions(spec, SOLUTIONS.test(text)))
        problems.push(`${where} region "${p.partId}": ${p.problem}`);
    }
    return shaded;
  };

  for (const q of questions) {
    const shaded = q.figure_spec != null && check(q.id, q.figure_spec, q.question_text);
    const inChoices = choices.some((c) => c.question_id === q.id);
    if (
      MENTIONS.test(q.question_text) &&
      !shaded &&
      !inChoices &&
      !/sector|circle/i.test(q.question_text)
    )
      problems.push(`${q.id}: the words mention a shaded region but the figure shades nothing`);
  }
  for (const c of choices)
    check(
      `${c.question_id} choice ${c.letter}`,
      c.choice_figure_spec,
      live.get(c.question_id)!.question_text
    );

  console.log(`${questions.length} live questions, ${regions} shaded regions checked.`);
  for (const p of problems) console.log(`- ${p}`);
  console.log(problems.length ? `${problems.length} problem(s).` : "No problems.");
  process.exit(problems.length ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

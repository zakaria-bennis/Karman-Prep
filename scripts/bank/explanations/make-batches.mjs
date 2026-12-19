// Explanations pass (2026-11-29). From a skill's snapshot, writes batches of at most 20 questions:
//   .work/<skill>/bNN.write.json  for the writer: question, choices, key, old explanation and hint
//   .work/<skill>/bNN.solve.json  for the checker's blind solve: question and choices only (no key,
//                                 no explanation)
//   .work/<skill>/bNN.keys.json   the stored keys, which the checker opens only after solving
// .work is git-ignored (real question text). Batches are fixed once made (sorted by id), so a
// fresh session gets the same batches. A gold question named on the card is left out of the batches
// (its explanation is on the card already and goes straight into the proposals).
//   node scripts/bank/explanations/make-batches.mjs <skill-id> [--size 20]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const [skill] = process.argv.slice(2);
const size = Number(process.argv[process.argv.indexOf("--size") + 1]) || 20;
if (!skill) throw new Error("usage: make-batches.mjs <skill-id>");
const all = JSON.parse(readFileSync(join(DATA, ".snapshot", `${skill}.json`), "utf8"));
const gold = new Set();
const goldFile = join(DATA, "gold", `${skill}.jsonl`);
if (existsSync(goldFile))
  for (const l of readFileSync(goldFile, "utf8").split("\n").filter(Boolean))
    gold.add(JSON.parse(l).id);

const view = (q, withKey) => {
  const v = {
    id: q.id,
    format: q.answer_format,
    level: q.difficulty_level,
    passage_intro: q.passage_intro || undefined,
    passage: q.passage || undefined,
    passage_a: q.passage_a || undefined,
    passage_b: q.passage_b || undefined,
    question: q.question_text,
    table: q.figure_table_data || undefined,
    chart: q.figure_chart_data || undefined,
    figure_spec: q.figure_spec || undefined,
    geometry: q.figure_geometry_data || undefined,
    has_drawn_svg: q.figure_svg ? true : undefined,
    image_url: q.image_url || undefined,
    image_alt: q.image_alt || undefined,
    choices:
      q.answer_format === "multiple_choice"
        ? q.answer_choices
            .sort((a, b) => a.letter.localeCompare(b.letter))
            .map((c) => ({
              letter: c.letter,
              text: c.choice_text,
              table: c.choice_table_data || undefined,
              figure: c.choice_figure_spec || undefined,
            }))
        : undefined,
  };
  if (withKey) {
    v.key = q.correct_answer;
    v.numeric_tolerance = q.numeric_tolerance ?? undefined;
    v.old_explanation = q.explanation_text;
    v.old_hint = q.hint;
  }
  return JSON.parse(JSON.stringify(v));
};

const rest = all.filter((q) => !gold.has(q.id));
const dir = join(DATA, ".work", skill);
mkdirSync(dir, { recursive: true });
const index = [];
for (let i = 0, b = 1; i < rest.length; i += size, b++) {
  const part = rest.slice(i, i + size);
  const name = `b${String(b).padStart(2, "0")}`;
  writeFileSync(
    join(dir, `${name}.write.json`),
    JSON.stringify(
      part.map((q) => view(q, true)),
      null,
      1
    )
  );
  writeFileSync(
    join(dir, `${name}.solve.json`),
    JSON.stringify(
      part.map((q) => view(q, false)),
      null,
      1
    )
  );
  writeFileSync(
    join(dir, `${name}.keys.json`),
    JSON.stringify(
      part.map((q) => ({ id: q.id, key: q.correct_answer })),
      null,
      1
    )
  );
  index.push({ batch: name, ids: part.map((q) => q.id) });
}
writeFileSync(join(dir, "index.json"), JSON.stringify(index, null, 1));
console.log(
  `${skill}: ${rest.length} questions in ${index.length} batches (${gold.size} gold left out)`
);

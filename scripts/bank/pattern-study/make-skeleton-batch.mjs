// Pattern study (2026-11-29), Part D: picks 20 real questions of one skill for the skeleton builder,
// leaving out questions already used in blind-test mixes (so judges keep seeing fresh real items).
// Usage: node make-skeleton-batch.mjs <dump-dir> <partd-skill-dir> <skill> <out.jsonl> [--n 20]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
const [dump, dir, skill, out] = process.argv.slice(2);
const n = process.argv.includes("--n") ? Number(process.argv[process.argv.indexOf("--n") + 1]) : 20;
const usedFile = join(dir, "used-real.txt");
const used = new Set(existsSync(usedFile) ? readFileSync(usedFile, "utf8").split("\n") : []);
const h = (s) =>
  createHash("sha256")
    .update("skel:" + s)
    .digest("hex");
const real = readFileSync(join(dump, "real.jsonl"), "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .filter((q) => q.skill72 === skill && !used.has(q.id));
const by = {};
for (const q of real.sort((a, b) => h(a.id).localeCompare(h(b.id))))
  (by[q.difficulty_level] ??= []).push(q);
const pick = [];
while (pick.length < n && Object.values(by).some((v) => v.length))
  for (const k of Object.keys(by).sort())
    if (by[k].length && pick.length < n) pick.push(by[k].shift());
writeFileSync(
  out,
  pick
    .map((q) =>
      JSON.stringify({
        id: q.id,
        level: q.difficulty_level,
        passage:
          [q.passage_intro, q.passage, q.passage_a, q.passage_b].filter(Boolean).join("\n\n") ||
          undefined,
        question: q.question_text,
        choices: q.choices.map((c) => `${c.letter}) ${c.text}`),
        correct: q.correct_answer,
      })
    )
    .join("\n") + "\n"
);
writeFileSync(usedFile, [...used, ...pick.map((q) => q.id)].filter(Boolean).join("\n"));
console.log(
  `skeleton batch ${pick.length} (levels ${pick.map((q) => q.difficulty_level).join(",")})`
);

// Pattern study (2026-11-29), Part B comparison: builds contrast batches of 20 (two labeled groups of 10)
// for one skill: level 1-2 against level 6-7, practice pool against exam pool, and the skill against a
// neighbor skill. Questions in either skill's check batch are left out (the second reader needs them fresh).
// Usage: node scripts/bank/pattern-study/make-contrast.mjs <dump-dir> <audit-dir> <batches-dir> <skill> <neighbor>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const [dumpDir, auditDir, bDir, skill, nbr] = process.argv.slice(2);
const lines = (f) =>
  existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean) : [];
const moving = new Set(lines(join(auditDir, "maybe-moving.txt")));
const audited = new Set(lines(join(auditDir, "read-ids.txt")));
const reserved = new Set(
  [skill, nbr].flatMap((s) => lines(join(bDir, `check-${s}.jsonl`)).map((l) => JSON.parse(l).id))
);
const rank = (id, salt) => createHash("sha256").update(`${salt}:${id}`).digest("hex");
const all = lines(join(dumpDir, "real.jsonl")).map((l) => JSON.parse(l));
const ok = (q) =>
  !moving.has(q.id) && !reserved.has(q.id) && (q.subject === "math" || audited.has(q.id));
const of = (s) => all.filter((q) => q.skill72 === s && ok(q));

function compact(q, group) {
  const o = { group, id: q.id, skill: q.skill72, level: q.difficulty_level, pool: q.pool };
  for (const k of ["passage_intro", "passage", "passage_a", "passage_b"]) if (q[k]) o[k] = q[k];
  o.question = q.question_text;
  if (q.choices?.length) o.choices = q.choices.map((c) => `${c.letter}) ${c.text ?? ""}`);
  o.correct = q.correct_answer;
  if (q.figure_table_data) o.table = q.figure_table_data;
  if (q.figure_spec) o.graph = q.figure_spec;
  if (q.figure_chart_data) o.chart = { ...q.figure_chart_data, extractor_note: undefined };
  if (q.figure_geometry_data) o.geometry = q.figure_geometry_data;
  if (q.image_alt) o.figure_description = q.image_alt;
  return o;
}
const take = (list, n, salt) =>
  [...list].sort((a, b) => rank(a.id, salt).localeCompare(rank(b.id, salt))).slice(0, n);
function write(name, A, B, labelA, labelB) {
  const rows = [...A.map((q) => compact(q, "A")), ...B.map((q) => compact(q, "B"))];
  writeFileSync(join(bDir, `${name}.jsonl`), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeFileSync(
    join(bDir, `${name}.groups.txt`),
    `A = ${labelA} (${A.length})\nB = ${labelB} (${B.length})\n`
  );
  console.log(name, A.length, B.length);
}
const S = of(skill);
write(
  `contrast-level-${skill}`,
  take(
    S.filter((q) => q.difficulty_level <= 2),
    10,
    "lv"
  ),
  take(
    S.filter((q) => q.difficulty_level >= 6),
    10,
    "lv"
  ),
  `${skill} at levels 1-2`,
  `${skill} at levels 6-7`
);
write(
  `contrast-pool-${skill}`,
  take(
    S.filter((q) => q.pool === "practice"),
    10,
    "pl"
  ),
  take(
    S.filter((q) => q.pool !== "practice"),
    10,
    "pl"
  ),
  `${skill}, practice pool`,
  `${skill}, exam pool (held back for full-length exams)`
);
if (nbr) {
  // match levels roughly: take 10 of each spread over levels
  const spread = (list, salt) => {
    const by = {};
    for (const q of take(list, list.length, salt)) (by[q.difficulty_level] ??= []).push(q);
    const out = [];
    while (out.length < 10 && Object.values(by).some((v) => v.length))
      for (const k of Object.keys(by).sort())
        if (by[k].length && out.length < 10) out.push(by[k].shift());
    return out;
  };
  write(`contrast-nbr-${skill}--${nbr}`, spread(S, "nb"), spread(of(nbr), "nb"), skill, nbr);
}

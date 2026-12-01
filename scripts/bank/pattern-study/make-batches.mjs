// Pattern study (2026-11-29), Part B: builds reader batches of at most 20 questions from the dump, in a
// scratch folder (they hold question text, so never in the repository). Questions the skill audit may
// move are left out; for Reading and Writing only audited questions are used.
// Usage: node scripts/bank/pattern-study/make-batches.mjs <dump-dir> <audit-dir> <out-dir>
//   writes dom-<code>-<n>.jsonl (20 across a domain's skills and levels), skill-<id>-<n>.jsonl (20 each,
//   spread over levels 1-7) and check-<id>.jsonl (20 fresh questions for the second reader), plus index.json.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const [dumpDir, auditDir, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const ts = readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8");
const SK = [];
for (const m of ts.matchAll(
  /id: "([^"]+)",\s*section: "([^"]+)",\s*domain: "([^"]+)",\s*name: "([^"]+)"/g
))
  SK.push({ id: m[1], section: m[2], domain: m[3], name: m[4] });
const info = new Map(SK.map((s) => [s.id, s]));
const DOM = {
  "Information and Ideas": "ii",
  "Craft and Structure": "cs",
  "Expression of Ideas": "ei",
  "Standard English Conventions": "sec",
  Algebra: "alg",
  "Advanced Math": "adv",
  "Problem-Solving and Data Analysis": "psda",
  "Geometry and Trigonometry": "geo",
};

const lines = (f) =>
  existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean) : [];
const moving = new Set(lines(join(auditDir, "maybe-moving.txt")));
const audited = new Set(lines(join(auditDir, "read-ids.txt")));
const rank = (id, salt) => createHash("sha256").update(`${salt}:${id}`).digest("hex");

const all = lines(join(dumpDir, "real.jsonl")).map((l) => JSON.parse(l));
const usable = all.filter(
  (q) => info.has(q.skill72) && !moving.has(q.id) && (q.subject === "math" || audited.has(q.id))
);

function compact(q) {
  const o = {
    id: q.id,
    skill: q.skill72,
    level: q.difficulty_level,
    format: q.answer_format === "numeric_entry" ? "student-produced response" : "multiple choice",
  };
  for (const k of ["passage_intro", "passage", "passage_a", "passage_b"]) if (q[k]) o[k] = q[k];
  o.question = q.question_text;
  if (q.choices?.length)
    o.choices = q.choices.map(
      (c) =>
        `${c.letter}) ${c.text ?? ""}${c.table ? " [table " + JSON.stringify(c.table) + "]" : ""}`
    );
  o.correct = q.correct_answer;
  if (q.figure_table_data) o.table = q.figure_table_data;
  if (q.figure_spec) o.graph = q.figure_spec;
  if (q.figure_chart_data)
    o.chart = {
      ...q.figure_chart_data,
      extractor_note: undefined,
      extracted_by: undefined,
      extracted_at: undefined,
    };
  if (q.figure_geometry_data) o.geometry = q.figure_geometry_data;
  if (q.image_alt) o.figure_description = q.image_alt;
  if (q.image_url && !q.image_alt) o.figure_note = "figure is an image (not shown)";
  return o;
}

/** Pick n questions spread over levels (round robin by level, then by sub-key), seeded. */
function spread(list, n, salt, subKey = () => "") {
  const by = new Map();
  for (const q of [...list].sort((a, b) => rank(a.id, salt).localeCompare(rank(b.id, salt)))) {
    const k = `${q.difficulty_level}|${subKey(q)}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(q);
  }
  const keys = [...by.keys()].sort((a, b) => rank(a, salt).localeCompare(rank(b, salt)));
  const out = [];
  while (out.length < n && keys.some((k) => by.get(k).length))
    for (const k of keys) if (by.get(k).length && out.length < n) out.push(by.get(k).shift());
  return out;
}

const index = { batches: [] };
const used = new Set();
const write = (name, qs, meta) => {
  writeFileSync(
    join(outDir, `${name}.jsonl`),
    qs.map((q) => JSON.stringify(compact(q))).join("\n") + "\n"
  );
  qs.forEach((q) => used.add(q.id));
  index.batches.push({ name, n: qs.length, ...meta });
};

// Domain batches: 2 x 20 per domain, spread over its skills and levels.
for (const [dom, code] of Object.entries(DOM)) {
  const pool = usable.filter((q) => info.get(q.skill72).domain === dom);
  const pick = spread(pool, 40, `dom-${code}`, (q) => q.skill72);
  write(`dom-${code}-1`, pick.slice(0, 20), { kind: "domain", domain: dom });
  write(`dom-${code}-2`, pick.slice(20, 40), { kind: "domain", domain: dom });
}
// Skill batches: up to 3 x 20 for reading (fewer if the skill is small), then 20 fresh for the check.
for (const s of SK) {
  const pool = usable.filter((q) => q.skill72 === s.id && !used.has(q.id));
  const nRead =
    pool.length >= 100
      ? 60
      : pool.length >= 60
        ? 40
        : Math.max(0, pool.length - Math.min(20, Math.floor(pool.length / 3)));
  const pick = spread(pool, nRead, `skill-${s.id}`);
  for (let i = 0; i * 20 < pick.length; i++)
    write(`skill-${s.id}-${i + 1}`, pick.slice(i * 20, i * 20 + 20), {
      kind: "skill",
      skill: s.id,
      domain: s.domain,
    });
  const rest = pool.filter((q) => !used.has(q.id));
  const check = spread(rest, 20, `check-${s.id}`);
  if (check.length)
    write(`check-${s.id}`, check, {
      kind: "check",
      skill: s.id,
      domain: s.domain,
      pool_left: rest.length,
    });
  index[`skill_pool:${s.id}`] = pool.length;
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 1));
console.log(`usable ${usable.length} of ${all.length}; batches ${index.batches.length}`);

// Pattern study (2026-11-29), Part B tally: counts what the readers recorded, per skill and per domain,
// so the sheets quote real frequencies instead of impressions. Reads readings/*.json (reader outputs).
// Usage: node scripts/bank/pattern-study/aggregate.mjs <readings-dir> <out-dir>
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const [inDir, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const ts = readFileSync(new URL("../../../src/lib/skills/ids72.ts", import.meta.url), "utf8");
const info = new Map();
for (const m of ts.matchAll(
  /id: "([^"]+)",\s*section: "([^"]+)",\s*domain: "([^"]+)",\s*name: "([^"]+)"/g
))
  info.set(m[1], { id: m[1], section: m[2], domain: m[3], name: m[4] });

const FREE = new Set([
  "right_answer_logic",
  "topic",
  "structure",
  "other_patterns",
  "given",
  "solution_path",
  "source_shown",
  "how",
  "spr_note",
  "pattern",
  "id",
  "level_notes",
  "labels",
  "stem_wording",
  "ask_template",
  "asked",
  "hard_words",
  "what_is_read",
  "axis_titles",
]);
const files = readdirSync(inDir).filter((f) => /^(dom|skill)-.*\.json$/.test(f));
const groups = new Map();
const batchPatterns = new Map();
const add = (k, q) => {
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(q);
};
for (const f of files) {
  let j;
  try {
    j = JSON.parse(readFileSync(join(inDir, f), "utf8"));
  } catch (e) {
    console.error("bad json", f, e.message);
    continue;
  }
  const batch = f.replace(/\.json$/, "");
  for (const q of j.questions || []) {
    const s = info.get(q.skill);
    add(`skill:${q.skill}`, q);
    if (s) (add(`domain:${s.domain}`, q), add(`section:${s.section}`, q));
  }
  const key = batch.startsWith("dom-")
    ? `domain:${info.get(j.questions?.[0]?.skill)?.domain}`
    : `skill:${j.questions?.[0]?.skill}`;
  if (!batchPatterns.has(key)) batchPatterns.set(key, []);
  for (const p of j.batch_patterns || []) batchPatterns.get(key).push({ ...p, batch });
  for (const n of j.never_seen || []) batchPatterns.get(key).push({ never: n, batch });
  if (j.level_notes) batchPatterns.get(key).push({ level_notes: j.level_notes, batch });
}

function walk(obj, prefix, out) {
  if (obj == null) return;
  if (Array.isArray(obj)) {
    for (const v of obj) if (typeof v !== "object") out.push([prefix, String(v)]);
    return;
  }
  if (typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if (FREE.has(k) || k === "distractors") continue;
      walk(v, prefix ? `${prefix}.${k}` : k, out);
    }
    return;
  }
  out.push([prefix, typeof obj === "boolean" ? (obj ? "true" : "false") : String(obj)]);
}

function tally(qs) {
  const fields = {};
  const n = qs.length;
  for (const q of qs) {
    const pairs = [];
    walk(q, "", pairs);
    const seen = new Set();
    for (const [k, v] of pairs) {
      if (["skill", "level", "format"].includes(k) && k !== "format") continue;
      const key = `${k}=${v}`;
      if (seen.has(key)) continue;
      seen.add(key);
      fields[k] ??= {};
      fields[k][v] = (fields[k][v] || 0) + 1;
    }
  }
  // distractor types: over wrong choices, and combos within a question
  const dType = {};
  const dCombo = {};
  let wrong = 0;
  for (const q of qs)
    for (const d of q.distractors || []) {
      wrong++;
      const types = [...(d.types || []), ...(d.origin ? [d.origin] : [])].map((t) =>
        String(t).replace(/^other:.*/, "other")
      );
      for (const t of types) dType[t] = (dType[t] || 0) + 1;
      const c = [...new Set(types)].sort().join("+");
      dCombo[c] = (dCombo[c] || 0) + 1;
    }
  const perQ = {};
  for (const q of qs) {
    const set = [
      ...new Set(
        (q.distractors || [])
          .flatMap((d) => [...(d.types || []), ...(d.origin ? [d.origin] : [])])
          .map((t) => String(t).replace(/^other:.*/, "other"))
      ),
    ]
      .sort()
      .join(" | ");
    perQ[set] = (perQ[set] || 0) + 1;
  }
  // numbers by level
  const byLevel = {};
  for (const q of qs) {
    const L = q.level;
    byLevel[L] ??= { n: 0, vocab_passage: [], vocab_choices: [], steps: [], drivers: {} };
    const b = byLevel[L];
    b.n++;
    if (typeof q.vocab_passage === "number") b.vocab_passage.push(q.vocab_passage);
    if (typeof q.vocab_choices === "number") b.vocab_choices.push(q.vocab_choices);
    if (typeof q.steps === "number") b.steps.push(q.steps);
    for (const d of q.difficulty_drivers || [])
      b.drivers[String(d).replace(/^other:.*/, "other")] =
        (b.drivers[String(d).replace(/^other:.*/, "other")] || 0) + 1;
  }
  const free = {};
  for (const k of [
    "stem_wording",
    "ask_template",
    "asked",
    "structure",
    "right_answer_logic",
    "hard_words",
    "topic",
  ]) {
    const vals = qs.flatMap((q) => (Array.isArray(q[k]) ? q[k] : q[k] ? [q[k]] : [])).map(String);
    if (!vals.length) continue;
    const c = {};
    for (const v of vals) c[v] = (c[v] || 0) + 1;
    free[k] = Object.entries(c).sort((a, b) => b[1] - a[1]);
  }
  return {
    n,
    fields,
    distractor_types: dType,
    distractor_combos: dCombo,
    distractor_sets_per_question: perQ,
    wrong_choices: wrong,
    by_level: byLevel,
    free,
  };
}

const mean = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : "–");
const sortObj = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
function md(key, t) {
  const name = key.startsWith("skill:")
    ? `${info.get(key.slice(6))?.name || key} (\`${key.slice(6)}\`)`
    : key.replace(/^\w+:/, "");
  let s = `# ${name}: what the readers recorded\n\n${t.n} questions read. Counts are questions (or wrong choices, for distractors). Made by \`aggregate.mjs\`.\n\n## Fields\n\n`;
  for (const [f, c] of Object.entries(t.fields).sort()) {
    const tot = Object.values(c).reduce((a, b) => a + b, 0);
    s += `- **${f}**: ${sortObj(c)
      .slice(0, 14)
      .map(([v, n]) => `${v} ${n}`)
      .join(", ")}${tot < t.n ? ` (of ${t.n})` : ""}\n`;
  }
  s += `\n## Distractors (${t.wrong_choices} wrong choices)\n\n- Types: ${sortObj(
    t.distractor_types
  )
    .map(([v, n]) => `${v} ${n} (${Math.round((100 * n) / Math.max(1, t.wrong_choices))}%)`)
    .join(", ")}\n- Type pairs on one choice: ${
    sortObj(t.distractor_combos)
      .filter(([k]) => k.includes("+"))
      .slice(0, 12)
      .map(([v, n]) => `${v} ${n}`)
      .join(", ") || "none"
  }\n- The three wrong choices of one question, as a set: ${sortObj(t.distractor_sets_per_question)
    .slice(0, 12)
    .map(([v, n]) => `{${v}} ${n}`)
    .join(
      "; "
    )}\n\n## By level\n\n| Level | n | Passage vocab (1-5) | Choice vocab (1-5) | Steps | Top difficulty drivers |\n|---|---|---|---|---|---|\n`;
  for (const [L, b] of Object.entries(t.by_level).sort())
    s += `| ${L} | ${b.n} | ${mean(b.vocab_passage)} | ${mean(b.vocab_choices)} | ${mean(b.steps)} | ${sortObj(
      b.drivers
    )
      .slice(0, 4)
      .map(([v, n]) => `${v} ${n}`)
      .join(", ")} |\n`;
  for (const [k, vals] of Object.entries(t.free)) {
    const recurring =
      k === "right_answer_logic" || k === "structure" || k === "topic"
        ? vals.slice(0, k === "topic" ? 40 : 25)
        : vals.slice(0, 25);
    s += `\n## ${k} (${vals.length} distinct)\n\n${recurring.map(([v, n]) => `- ${n > 1 ? `(${n}) ` : ""}${v}`).join("\n")}\n`;
  }
  const bp = batchPatterns.get(key) || [];
  if (bp.length) {
    s += `\n## Readers' batch patterns\n\n${bp
      .filter((p) => p.pattern)
      .map((p) => `- [${p.kind}] ${p.pattern} (${p.holds_in}/${p.of}; ${p.batch})`)
      .join("\n")}\n\n### Never seen\n\n${bp
      .filter((p) => p.never)
      .map((p) => `- ${p.never} (${p.batch})`)
      .join("\n")}\n\n### Level notes\n\n${bp
      .filter((p) => p.level_notes)
      .map((p) => `- ${p.batch}: ${p.level_notes}`)
      .join("\n")}\n`;
  }
  return s;
}

const all = {};
for (const [k, qs] of groups) {
  const t = tally(qs);
  all[k] = t;
  writeFileSync(join(outDir, `${k.replace(/[: ]/g, "_")}.md`), md(k, t));
}
writeFileSync(join(outDir, "tallies.json"), JSON.stringify(all));
console.log(`files ${files.length}; groups ${groups.size}`);

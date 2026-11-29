// Skill audit (2026-11-29): joins reader verdicts to the drawn questions' current skills and counts the
// proposed moves. Writes a verdict file (id, pool, current skill, proposed skill, confidence, runner-up,
// reason) and a summary. Proposes only: nothing here touches the database.
// Usage: node scripts/bank/skill-audit/merge-verdicts.mjs <questions.jsonl> <verdicts-dir> <out-dir> [--overrides file.jsonl]
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const [input, vdir, outDir] = args;
if (!input || !vdir || !outDir)
  throw new Error("usage: merge-verdicts.mjs <questions.jsonl> <verdicts-dir> <out-dir>");
const ovFile = args.includes("--overrides") ? args[args.indexOf("--overrides") + 1] : null;
const here = dirname(fileURLToPath(import.meta.url));
const defs = JSON.parse(readFileSync(join(here, "definitions.json"), "utf8"));
const ids72 = new Set(defs.skills.map((s) => s.id));
const nameOf = new Map(defs.skills.map((s) => [s.id, s.name]));
const jl = (f) =>
  readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

const qs = jl(input);
const verdict = new Map();
for (const f of readdirSync(vdir)
  .filter((f) => f.endsWith(".jsonl"))
  .sort())
  for (const v of jl(join(vdir, f))) verdict.set(v.id, v);
const overrides = new Map(ovFile && existsSync(ovFile) ? jl(ovFile).map((o) => [o.id, o]) : []);

const rows = [];
const missing = [];
const invalid = [];
for (const q of qs) {
  let v = verdict.get(q.id);
  if (!v) {
    missing.push(q.id);
    continue;
  }
  if (!ids72.has(v.skill)) invalid.push(q.id);
  const o = overrides.get(q.id);
  rows.push({
    id: q.id,
    pool: q.pool,
    first_line: (q.question_text ?? "").replace(/\s+/g, " ").slice(0, 140),
    current_skill: q.current_skill,
    proposed_skill: o ? o.skill : v.skill,
    move: (o ? o.skill : v.skill) !== q.current_skill,
    confidence: o ? o.confidence : v.confidence,
    runner_up: v.runner_up ?? null,
    reason: o
      ? `${o.reason} (orchestrator's spot-check overrode the reader, who chose ${v.skill})`
      : v.reason,
    reader_skill: v.skill,
  });
}

const per = {};
const pairs = {};
for (const r of rows) {
  per[r.current_skill] ??= { name: nameOf.get(r.current_skill), sampled: 0, moved: 0, low: 0 };
  per[r.current_skill].sampled++;
  if (r.move) {
    per[r.current_skill].moved++;
    const k = `${r.current_skill} -> ${r.proposed_skill}`;
    pairs[k] = (pairs[k] ?? 0) + 1;
  }
  if (r.confidence === "low") per[r.current_skill].low++;
}
const moved = rows.filter((r) => r.move);
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const bySection = (p) => rows.filter((r) => r.current_skill.startsWith(p));
const summary = {
  sampled: rows.length,
  missing_verdicts: missing.length,
  invalid_skill_ids: invalid.length,
  moved: moved.length,
  moved_pct: pct(moved.length, rows.length),
  moved_high: moved.filter((r) => r.confidence === "high").length,
  moved_medium: moved.filter((r) => r.confidence === "medium").length,
  moved_low: moved.filter((r) => r.confidence === "low").length,
  low_confidence_all: rows.filter((r) => r.confidence === "low").length,
  rw: { sampled: bySection("rw-").length, moved: bySection("rw-").filter((r) => r.move).length },
  math: { sampled: bySection("m-").length, moved: bySection("m-").filter((r) => r.move).length },
  by_pool: Object.fromEntries(
    ["practice", "test", "tryout"].map((p) => {
      const l = rows.filter((r) => r.pool === p);
      return [p, { sampled: l.length, moved: l.filter((r) => r.move).length }];
    })
  ),
  per_skill: Object.fromEntries(
    Object.entries(per)
      .map(([k, v]) => [k, { ...v, moved_pct: pct(v.moved, v.sampled) }])
      .sort((a, b) => b[1].moved_pct - a[1].moved_pct || a[0].localeCompare(b[0]))
  ),
  top_moves: Object.entries(pairs)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => ({ move: k, n })),
};
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "verdicts.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 1) + "\n");
console.log(
  JSON.stringify(
    { ...summary, per_skill: undefined, top_moves: summary.top_moves.slice(0, 15) },
    null,
    1
  )
);
if (missing.length) console.error("missing verdicts:", missing.length);

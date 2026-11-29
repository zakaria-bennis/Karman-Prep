// Skill audit, phase 1 (2026-11-29): draws a fixed, seeded sample of real live questions from each of the
// 72 skills and writes each one in full (stem, passage, choices, answer, figure data) for the readers.
// READ ONLY: it never writes to the database.
// Usage: node scripts/bank/skill-audit/draw-sample.mjs <env-file> <out-dir> [--per-skill 15] [--seed karman-audit-1] [--all]
//   --all writes every real live question instead of a sample (for the full run).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");

const args = process.argv.slice(2);
const [envFile, outDir] = args;
if (!envFile || !outDir) throw new Error("usage: draw-sample.mjs <env-file> <out-dir>");
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};
const PER = Number(opt("--per-skill", "15"));
const SEED = opt("--seed", "karman-audit-1");
const ALL = args.includes("--all");

const env = {};
for (const line of readFileSync(envFile, "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function pages(table, columns, key, filter) {
  const rows = [];
  let last = null;
  for (;;) {
    let q = db.from(table).select(columns).order(key, { ascending: true }).limit(1000);
    if (filter) q = filter(q);
    if (last !== null) q = q.gt(key, last);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
    last = data[data.length - 1][key];
  }
}

const real = await pages("quiz_questions", "id, subject, pool, origin, skill_id", "id", (q) =>
  q.eq("is_live", true).or("origin.is.null,origin.neq.generated")
);
const tags = await pages(
  "question_skills72",
  "question_id, skill_id, decided_by, confidence, poor_fit",
  "question_id"
);
const tagOf = new Map(tags.map((t) => [t.question_id, t]));
console.error(`real live questions: ${real.length}; tags read: ${tags.length}`);

const bySkill = new Map();
let untagged = 0;
let colDisagree = 0;
for (const q of real) {
  const t = tagOf.get(q.id);
  if (!t) {
    untagged++;
    continue;
  }
  if (q.skill_id && q.skill_id !== t.skill_id) colDisagree++;
  if (!bySkill.has(t.skill_id)) bySkill.set(t.skill_id, []);
  bySkill.get(t.skill_id).push(q);
}
console.error(
  `untagged: ${untagged}; quiz_questions.skill_id disagrees with question_skills72: ${colDisagree}`
);

// Seeded order: sort by a hash of seed + id, so the same seed always draws the same questions.
const rank = (id) => createHash("sha256").update(`${SEED}:${id}`).digest("hex");
const chosen = [];
const counts = {};
for (const [skill, list] of [...bySkill.entries()].sort()) {
  counts[skill] = list.length;
  const sorted = [...list].sort((a, b) => rank(a.id).localeCompare(rank(b.id)));
  chosen.push(...(ALL ? sorted : sorted.slice(0, PER)));
}

const full = [];
for (let i = 0; i < chosen.length; i += 100) {
  const ids = chosen.slice(i, i + 100).map((q) => q.id);
  const { data, error } = await db
    .from("quiz_questions")
    .select(
      "id, subject, pool, answer_format, passage_intro, passage, passage_a, passage_b, question_text, correct_answer, figure_kind, figure_table_data, figure_chart_data, figure_graph_data, figure_geometry_data, figure_spec, image_url, image_alt"
    )
    .in("id", ids);
  if (error) throw new Error(error.message);
  const { data: ch, error: e2 } = await db
    .from("answer_choices")
    .select("question_id, letter, choice_text, choice_table_data")
    .in("question_id", ids);
  if (e2) throw new Error(e2.message);
  for (const q of data) {
    q.choices = ch
      .filter((c) => c.question_id === q.id)
      .sort((a, b) => a.letter.localeCompare(b.letter))
      .map(({ letter, choice_text, choice_table_data }) => ({
        letter,
        choice_text,
        ...(choice_table_data ? { table: choice_table_data } : {}),
      }));
    const t = tagOf.get(q.id);
    q.current_skill = t.skill_id;
    q.tag_decided_by = t.decided_by;
    full.push(q);
  }
}
const keep = (v) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length);
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => keep(v)));
mkdirSync(outDir, { recursive: true });
const order = new Map(chosen.map((q, i) => [q.id, i]));
full.sort((a, b) => order.get(a.id) - order.get(b.id));
writeFileSync(
  join(outDir, ALL ? "all.jsonl" : "sample.jsonl"),
  full.map((q) => JSON.stringify(compact(q))).join("\n") + "\n"
);
writeFileSync(
  join(outDir, "skill-counts.json"),
  JSON.stringify({ seed: SEED, perSkill: PER, real: real.length, untagged, counts }, null, 1)
);
console.error(`wrote ${full.length} questions to ${outDir}`);

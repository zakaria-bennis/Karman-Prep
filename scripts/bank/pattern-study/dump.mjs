// Pattern study (2026-11-29): dumps real live questions (all) and a seeded sample of the old generated
// questions (per skill) to JSONL in a scratch folder, for measurement. READ ONLY: never writes to the
// database. Output holds question text, so it must stay OUT of the repository (copyright).
// Usage: node scripts/bank/pattern-study/dump.mjs <env-file> <out-dir> [--gen-per-skill 80]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");
const args = process.argv.slice(2);
const [envFile, outDir] = args;
if (!envFile || !outDir) throw new Error("usage: dump.mjs <env-file> <out-dir>");
const GEN = Number(
  args.includes("--gen-per-skill") ? args[args.indexOf("--gen-per-skill") + 1] : 80
);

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
  let size = 1000;
  for (;;) {
    let q = db.from(table).select(columns).order(key, { ascending: true }).limit(size);
    if (filter) q = filter(q);
    if (last !== null) q = q.gt(key, last);
    const { data, error } = await q;
    if (error) {
      if (size <= 50) throw new Error(`${table}: ${error.message}`);
      size = Math.floor(size / 2);
      continue;
    }
    rows.push(...data);
    if (data.length < size) return rows;
    last = data[data.length - 1][key];
  }
}

const META =
  "id, subject, pool, origin, generator, skill_id, difficulty_level, answer_format, is_live";
const real = await pages("quiz_questions", META, "id", (q) =>
  q.eq("is_live", true).or("origin.is.null,origin.neq.generated")
);
const gen = await pages("quiz_questions", META, "id", (q) => q.eq("origin", "generated"));
const tags = await pages("question_skills72", "question_id, skill_id", "question_id");
const tagOf = new Map(tags.map((t) => [t.question_id, t.skill_id]));
console.error(`real ${real.length}, generated ${gen.length}, tags ${tags.length}`);

const rank = (id) => createHash("sha256").update(`pattern-study:${id}`).digest("hex");
const genBy = new Map();
for (const q of gen) {
  const s = tagOf.get(q.id) || q.skill_id || "untagged";
  if (!genBy.has(s)) genBy.set(s, []);
  genBy.get(s).push(q);
}
const genPick = [];
const genCounts = {};
for (const [s, list] of genBy) {
  genCounts[s] = list.length;
  genPick.push(...list.sort((a, b) => rank(a.id).localeCompare(rank(b.id))).slice(0, GEN));
}

async function full(metaRows, file, kind) {
  const out = [];
  for (let i = 0; i < metaRows.length; i += 100) {
    const ids = metaRows.slice(i, i + 100).map((q) => q.id);
    let data, ch;
    for (let tries = 0; ; tries++) {
      const r1 = await db
        .from("quiz_questions")
        .select(
          "id, passage_intro, passage, passage_a, passage_b, question_text, correct_answer, figure_kind, figure_table_data, figure_chart_data, figure_graph_data, figure_geometry_data, figure_spec, image_url, image_alt"
        )
        .in("id", ids);
      const r2 = await db
        .from("answer_choices")
        .select("question_id, letter, choice_text, choice_table_data")
        .in("question_id", ids);
      if (!r1.error && !r2.error) {
        data = r1.data;
        ch = r2.data;
        break;
      }
      if (tries > 3) throw new Error((r1.error || r2.error).message);
      await new Promise((r) => setTimeout(r, 2000));
    }
    const meta = new Map(metaRows.map((m) => [m.id, m]));
    for (const q of data) {
      const m = meta.get(q.id);
      out.push({
        ...m,
        ...q,
        kind,
        skill72: tagOf.get(q.id) || m.skill_id || null,
        choices: ch
          .filter((c) => c.question_id === q.id)
          .sort((a, b) => a.letter.localeCompare(b.letter))
          .map((c) => ({
            letter: c.letter,
            text: c.choice_text,
            table: c.choice_table_data || undefined,
          })),
      });
    }
  }
  writeFileSync(join(outDir, file), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
  return out.length;
}
mkdirSync(outDir, { recursive: true });
console.error("real written", await full(real, "real.jsonl", "real"));
console.error("generated sample written", await full(genPick, "gen.jsonl", "generated"));
writeFileSync(join(outDir, "gen-counts.json"), JSON.stringify(genCounts, null, 1));

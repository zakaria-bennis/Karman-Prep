// Generation v2 (2026-12-01): reads every ORIGINAL question of one 72-skill tag, live or not, with its
// choices, to JSONL in a folder outside the repo. READ ONLY: never writes to the database. Output holds
// question text, so it must stay out of git.
// Usage (run from the main checkout, which has .env.local and node_modules):
//   node <this file> <env-file> <skill72> <out.jsonl>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");
const [envFile, skill, out] = process.argv.slice(2);
if (!envFile || !skill || !out)
  throw new Error("usage: fetch-skill.mjs <env-file> <skill72> <out>");
const env = {};
for (const line of readFileSync(envFile, "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
const tags = must(await db.from("question_skills72").select("question_id").eq("skill_id", skill));
const ids = tags.map((t) => t.question_id);
// --untagged-math-text <word>: also take untagged, not-live original Math questions whose text has <word>
const ai = process.argv.indexOf("--untagged-math-text");
if (ai > 0) {
  const word = process.argv[ai + 1];
  const extra = must(
    await db
      .from("quiz_questions")
      .select("id, origin")
      .eq("is_live", false)
      .eq("subject", "math")
      .ilike("question_text", `%${word}%`)
      .limit(1000)
  ).filter((q) => q.origin !== "generated");
  const tagged = new Set();
  for (let i = 0; i < extra.length; i += 80) {
    const r = must(
      await db
        .from("question_skills72")
        .select("question_id")
        .in(
          "question_id",
          extra.slice(i, i + 80).map((q) => q.id)
        )
    );
    for (const t of r) tagged.add(t.question_id);
  }
  for (const q of extra) if (!tagged.has(q.id) && !ids.includes(q.id)) ids.push(q.id);
}
const rows = [];
for (let i = 0; i < ids.length; i += 100) {
  const part = ids.slice(i, i + 100);
  const qs = must(
    await db
      .from("quiz_questions")
      .select(
        "id, subject, pool, origin, skill_id, difficulty_level, answer_format, is_live, passage_intro, passage, question_text, correct_answer, figure_kind, figure_table_data, figure_chart_data, figure_graph_data, figure_geometry_data, figure_spec, image_url, image_alt"
      )
      .in("id", part)
  );
  const ch = must(
    await db
      .from("answer_choices")
      .select("question_id, letter, choice_text")
      .in("question_id", part)
  );
  for (const q of qs) {
    if (q.origin === "generated") continue;
    rows.push({
      ...q,
      skill72: skill,
      choices: ch
        .filter((c) => c.question_id === q.id)
        .sort((a, b) => a.letter.localeCompare(b.letter))
        .map((c) => ({ letter: c.letter, text: c.choice_text })),
    });
  }
}
rows.sort((a, b) => a.difficulty_level - b.difficulty_level || a.id.localeCompare(b.id));
writeFileSync(out, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
const by = {};
for (const r of rows) {
  const k = `L${r.difficulty_level} ${r.is_live ? "live" : "not-live"} ${r.pool}`;
  by[k] = (by[k] || 0) + 1;
}
console.log(rows.length, JSON.stringify(by));

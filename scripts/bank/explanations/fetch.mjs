// Explanations pass (2026-11-29). READ ONLY. Snapshots the real practice-pool questions of the given
// skills from the live bank into <KARMAN_BANK_DATA>/explanations/.snapshot/ (git-ignored: real question
// text stays out of the repo). Practice pool = is_live, publish_ready*, pool "practice", origin not
// "generated", skill from question_skills72.
//   node scripts/bank/explanations/fetch.mjs --counts            (counts per skill, no snapshot)
//   node scripts/bank/explanations/fetch.mjs <skill-id> [...]    (snapshot those skills)
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { db, selectAll } from "../db.mjs";

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const args = process.argv.slice(2);

async function poolRows() {
  const rows = await selectAll(
    "quiz_questions",
    "id, pool, origin, is_live, publish_status, archived_at",
    {
      filter: (q) =>
        q
          .eq("is_live", true)
          .in("publish_status", ["publish_ready", "publish_ready_with_verified_repair"])
          .eq("pool", "practice")
          .is("archived_at", null),
    }
  );
  return rows.filter((r) => r.origin !== "generated");
}

const pool = await poolRows();
const poolIds = new Set(pool.map((r) => r.id));
const tags = await selectAll("question_skills72", "question_id, skill_id", {
  pageSize: 1000,
}).catch(async () => {
  // question_skills72 has no id column: page by question_id
  const out = [];
  let last = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data, error } = await db
      .from("question_skills72")
      .select("question_id, skill_id")
      .order("question_id")
      .gt("question_id", last)
      .limit(1000);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
    last = data[data.length - 1].question_id;
  }
  return out;
});
const skillOf = new Map();
for (const t of tags) if (poolIds.has(t.question_id)) skillOf.set(t.question_id, t.skill_id);

if (args[0] === "--counts") {
  const n = {};
  for (const s of skillOf.values()) n[s] = (n[s] ?? 0) + 1;
  console.log(JSON.stringify({ pool: pool.length, tagged: skillOf.size }));
  for (const [s, c] of Object.entries(n).sort((a, b) => b[1] - a[1])) console.log(c, s);
  process.exit(0);
}

for (const skill of args) {
  const ids = [...skillOf]
    .filter(([, s]) => s === skill)
    .map(([id]) => id)
    .sort();
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const [{ data: qs, error: e1 }, { data: keys, error: e2 }] = await Promise.all([
      db.from("quiz_questions").select("*, answer_choices(*)").in("id", part),
      db
        .from("answer_key_entries")
        .select("id, question_id, raw_model_response")
        .in("question_id", part),
    ]);
    if (e1 || e2) throw new Error((e1 ?? e2).message);
    const keyOf = new Map(keys.map((k) => [k.question_id, k]));
    for (const q of qs) out.push({ ...q, skill72: skill, key_entry: keyOf.get(q.id) ?? null });
  }
  out.sort((a, b) => a.id.localeCompare(b.id));
  mkdirSync(join(DATA, ".snapshot"), { recursive: true });
  writeFileSync(join(DATA, ".snapshot", `${skill}.json`), JSON.stringify(out));
  console.log(`${skill}: ${out.length} questions snapshotted`);
}

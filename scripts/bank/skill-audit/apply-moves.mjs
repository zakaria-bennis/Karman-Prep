// Skill audit (2026-11-29): applies the "apply" moves from the audit's proposal file to
// question_skills72.skill_id, and nothing else. DRY RUN unless --apply is given.
// Before any change it reads every listed row, checks the row's current skill still matches the
// proposal's current skill, and writes a backup of the old values. A row that changed since the audit is
// skipped and reported, never overwritten. Each update is also conditioned on the old skill, so a row that
// changes between the check and the write is left alone.
// Usage: node scripts/bank/skill-audit/apply-moves.mjs <env-file> <proposal.json> [--apply] [--backup-dir dir]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");

const args = process.argv.slice(2);
const [envFile, proposalFile] = args;
if (!envFile || !proposalFile)
  throw new Error("usage: apply-moves.mjs <env-file> <proposal.json> [--apply] [--backup-dir dir]");
const APPLY = args.includes("--apply");
const backupDir = args.includes("--backup-dir")
  ? args[args.indexOf("--backup-dir") + 1]
  : join(dirname(fileURLToPath(import.meta.url)), "backups");

const env = {};
for (const line of readFileSync(envFile, "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const defs = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "definitions.json"), "utf8")
);
const ids72 = new Set(defs.skills.map((s) => s.id));
const proposal = JSON.parse(readFileSync(proposalFile, "utf8"));
const moves = proposal.apply;
if (!Array.isArray(moves)) throw new Error("proposal file has no apply list");
for (const m of moves) {
  if (
    !m.id ||
    !ids72.has(m.current_skill) ||
    !ids72.has(m.proposed_skill) ||
    m.current_skill === m.proposed_skill
  )
    throw new Error(`bad move row: ${JSON.stringify(m)}`);
}
if (new Set(moves.map((m) => m.id)).size !== moves.length)
  throw new Error("duplicate ids in apply list");

// Read the current rows.
const current = new Map();
for (let i = 0; i < moves.length; i += 200) {
  const ids = moves.slice(i, i + 200).map((m) => m.id);
  const { data, error } = await db.from("question_skills72").select("*").in("question_id", ids);
  if (error) throw new Error(error.message);
  for (const r of data) current.set(r.question_id, r);
}
const ready = [];
const stale = [];
const missing = [];
for (const m of moves) {
  const r = current.get(m.id);
  if (!r) missing.push(m.id);
  else if (r.skill_id !== m.current_skill)
    stale.push({ id: m.id, expected: m.current_skill, found: r.skill_id });
  else ready.push(m);
}

mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupFile = join(
  backupDir,
  `question_skills72-before-${stamp}${APPLY ? "" : "-dryrun"}.jsonl`
);
writeFileSync(backupFile, ready.map((m) => JSON.stringify(current.get(m.id))).join("\n") + "\n");

console.log(
  `${APPLY ? "APPLY" : "DRY RUN"}: ${moves.length} moves listed, ${ready.length} ready, ${stale.length} changed since the audit (skipped), ${missing.length} without a row (skipped)`
);
console.log(`backup of the old rows: ${backupFile}`);
for (const s of stale) console.log(`  skipped ${s.id}: expected ${s.expected}, found ${s.found}`);
for (const id of missing) console.log(`  skipped ${id}: no question_skills72 row`);

if (!APPLY) {
  console.log("Nothing changed. Run again with --apply to write.");
  process.exit(0);
}
let done = 0;
const failed = [];
for (const m of ready) {
  const { data, error } = await db
    .from("question_skills72")
    .update({ skill_id: m.proposed_skill })
    .eq("question_id", m.id)
    .eq("skill_id", m.current_skill)
    .select("question_id");
  if (error || !data?.length)
    failed.push({ id: m.id, error: error?.message ?? "row changed before the write" });
  else done++;
}
console.log(`updated ${done} rows; ${failed.length} failed`);
for (const f of failed) console.log(`  failed ${f.id}: ${f.error}`);

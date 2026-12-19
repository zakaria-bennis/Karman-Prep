/*
 * Explanations pass: read-only final check after the write. Founder-list rows unchanged since the
 * snapshot, a sample of non-target practice rows not touched since the write began, and three updated
 * questions laid out the way the student portal lays them out (layoutExplanation).
 *   npx tsx --env-file=<env> scripts/bank/explanations/final-check.ts <write-start-iso>
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { layoutExplanation } from "../../../src/lib/quiz/explanation-layout";

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const since = process.argv[2];
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const sha = (t: string | null) =>
  t == null ? null : createHash("sha256").update(t, "utf8").digest("hex");
const lines = (f: string) =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));

async function main() {
  const targets = new Set(
    readdirSync(join(DATA, "final")).flatMap((f) => lines(join(DATA, "final", f)).map((r) => r.id))
  );
  const snap = new Map<string, { explanation_text: string | null; hint: string | null }>();
  for (const f of readdirSync(join(DATA, ".snapshot")))
    for (const q of JSON.parse(readFileSync(join(DATA, ".snapshot", f), "utf8"))) snap.set(q.id, q);
  // founder rows
  const founder = readdirSync(join(DATA, "founder"))
    .filter((f) => f.startsWith("rw-"))
    .flatMap((f) => lines(join(DATA, "founder", f)).map((r) => r.id as string));
  const { data: fr } = await db
    .from("quiz_questions")
    .select("id, explanation_text, hint, updated_at")
    .in("id", founder);
  let fsame = 0;
  for (const r of fr ?? []) {
    const s = snap.get(r.id);
    if (
      s &&
      sha(s.explanation_text) === sha(r.explanation_text) &&
      s.hint === r.hint &&
      r.updated_at < since
    )
      fsame++;
  }
  console.log(JSON.stringify({ founder_rows: founder.length, untouched: fsame }));
  // non-target rows in the 16 snapshots
  const others = [...snap.keys()].filter((id) => !targets.has(id) && !founder.includes(id));
  const { data: or } = await db
    .from("quiz_questions")
    .select("id, updated_at")
    .in("id", others.slice(0, 200));
  console.log(
    JSON.stringify({
      other_snapshot_rows: others.length,
      touched_since_write: (or ?? []).filter((r) => r.updated_at >= since).length,
    })
  );
  // any practice row updated since the write began that is not a target
  const recent: string[] = [];
  for (let p = 0; ; p++) {
    const { data } = await db
      .from("quiz_questions")
      .select("id")
      .gte("updated_at", since)
      .order("id")
      .range(p * 1000, p * 1000 + 999);
    if (!data?.length) break;
    recent.push(...data.map((r) => r.id as string));
  }
  const stray = recent.filter((id) => !targets.has(id));
  console.log(
    JSON.stringify({
      rows_updated_since_write: recent.length,
      of_them_not_targets: stray.length,
      stray_sample: stray.slice(0, 5),
    })
  );
  // three as the portal reads them
  const picks = ["rw-comparing-two-texts", "rw-advanced-vocabulary", "rw-reading-tables"].map(
    (s) => lines(join(DATA, "final", `${s}.jsonl`))[3].id
  );
  const { data: three } = await db
    .from("quiz_questions")
    .select("id, explanation_text, hint")
    .in("id", picks);
  for (const q of three ?? []) {
    const blocks = layoutExplanation(q.explanation_text ?? "");
    console.log(`\n=== ${q.id} (${blocks.length} blocks) hint: ${q.hint}`);
    console.log(JSON.stringify(blocks).slice(0, 900));
  }
}
main();

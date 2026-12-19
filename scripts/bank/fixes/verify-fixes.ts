/*
 * Fixes job: READ ONLY final check. Every question this job wrote (applied.jsonl and the re-explained
 * moved question) has a seal that verifies the way the app checks it, and the only quiz_questions rows
 * updated since the job's first write are those questions.
 *   npx tsx --env-file=<env> scripts/bank/fixes/verify-fixes.ts <first-write-iso>
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  catalogQuestionPayloadHash,
  readCatalogQuestionScope,
} from "../../../src/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "../../../src/types/quiz";

type Json = Record<string, unknown>;
const since = process.argv[2];
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
function sealOf(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const env = raw as Json;
  const ev = (env.kind === "independently_confirmed_generated" ? env.evidence : env) as Json;
  const tags = ev?.approved_tags as Json | undefined;
  return typeof tags?.question_payload_sha256 === "string" ? tags.question_payload_sha256 : null;
}
(async () => {
  const applied = readFileSync(
    join(
      process.env.KARMAN_BANK_DATA ??
        join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
      "fixes",
      "applied.jsonl"
    ),
    "utf8"
  )
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  const text = applied.filter((a) => a.kind === "text").map((a) => a.id as string);
  const moved = applied.filter((a) => a.kind === "move").map((a) => a.id as string);
  const expected = new Set([...text, ...moved]); // the moved question was re-explained, so its row changed too
  const tally: Record<string, number> = {};
  for (const id of expected) {
    const [{ data: row }, { data: keys }] = await Promise.all([
      db.from("quiz_questions").select("*, answer_choices(*)").eq("id", id).maybeSingle(),
      db.from("answer_key_entries").select("raw_model_response").eq("question_id", id),
    ]);
    const raw = (keys ?? [])[0]?.raw_model_response;
    let ok = !!row && sealOf(raw) === catalogQuestionPayloadHash(row as QuizQuestionWithChoices);
    try {
      readCatalogQuestionScope(raw);
    } catch {
      ok = false;
    }
    const k = ok ? "seal ok" : "SEAL PROBLEM";
    tally[k] = (tally[k] ?? 0) + 1;
  }
  const changed: string[] = [];
  for (let p = 0; ; p++) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id")
      .gte("updated_at", since)
      .order("id")
      .range(p * 1000, p * 1000 + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    changed.push(...data.map((r) => r.id as string));
  }
  const { data: sk } = await db
    .from("question_skills72")
    .select("question_id, skill_id")
    .in("question_id", moved);
  console.log(
    JSON.stringify({
      written: expected.size,
      ...tally,
      rows_changed_since: changed.length,
      unexpected: changed.filter((id) => !expected.has(id)),
      moves_now: sk,
    })
  );
})();

/*
 * Explanations pass: read-only check after apply.ts --write. For every id in final/<skill>.jsonl,
 * reads the live row and compares explanation_text and hint with final/ byte for byte, checks
 * explanation_per_choice is null, and checks the seal the way the app does (the stored
 * question_payload_sha256 equals catalogQuestionPayloadHash of the row, and readCatalogQuestionScope
 * accepts the key entry).
 *   npx tsx --env-file=<env> scripts/bank/explanations/verify.ts <skill> [...]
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
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
function sealOf(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const env = raw as Json;
  const ev = (env.kind === "independently_confirmed_generated" ? env.evidence : env) as Json;
  const tags = ev?.approved_tags as Json | undefined;
  return typeof tags?.question_payload_sha256 === "string" ? tags.question_payload_sha256 : null;
}

async function main() {
  const total: Record<string, number> = {};
  for (const skill of process.argv.slice(2)) {
    const finals = readFileSync(join(DATA, "final", `${skill}.jsonl`), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Json);
    const tally: Record<string, number> = {};
    const bad: string[] = [];
    for (const f of finals) {
      const id = String(f.id);
      const [{ data: row }, { data: keys }] = await Promise.all([
        db.from("quiz_questions").select("*, answer_choices(*)").eq("id", id).maybeSingle(),
        db.from("answer_key_entries").select("raw_model_response").eq("question_id", id),
      ]);
      const problems: string[] = [];
      if (!row) problems.push("no row");
      else {
        if (row.explanation_text !== f.explanation) problems.push("explanation differs");
        if (row.hint !== f.hint) problems.push("hint differs");
        if (row.explanation_per_choice !== null) problems.push("per-choice not null");
        const raw = (keys ?? [])[0]?.raw_model_response;
        if (sealOf(raw) !== catalogQuestionPayloadHash(row as QuizQuestionWithChoices))
          problems.push("seal does not match");
        try {
          readCatalogQuestionScope(raw);
        } catch {
          problems.push("scope unreadable");
        }
      }
      const k = problems.length ? problems.join(", ") : "ok";
      tally[k] = (tally[k] ?? 0) + 1;
      if (problems.length) bad.push(`${id} ${k}`);
    }
    console.log(JSON.stringify({ skill, rows: finals.length, ...tally }));
    for (const b of bad.slice(0, 10)) console.log("  " + b);
    for (const [k, v] of Object.entries(tally)) total[k] = (total[k] ?? 0) + v;
  }
  console.log(JSON.stringify({ total }));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

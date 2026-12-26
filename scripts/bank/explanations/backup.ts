/*
 * Explanations pass: backup and restore for the rows apply.ts writes (founder approved the write 2026-11-30).
 *
 * Backup (read only): for every id in final/<skill>.jsonl, saves the live explanation_text, hint,
 * explanation_per_choice, updated_at, and the question's answer-key entry (its id, its whole
 * raw_model_response, and the question_payload_sha256 seal inside it) to
 * <KARMAN_BANK_DATA>/explanations/backups/<timestamp>.jsonl.
 *   npx tsx --env-file=<env> scripts/bank/explanations/backup.ts <skill> [...]
 *
 * Restore: puts those exact values back (explanation_text, hint, explanation_per_choice on the
 * question; raw_model_response on the key entry). Optional --ids a,b,c limits it to some questions.
 *   npx tsx --env-file=<env> scripts/bank/explanations/backup.ts --restore backups/<file>.jsonl [--ids ...]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

type Json = Record<string, unknown>;
// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const args = process.argv.slice(2);
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } }
);
const jsonl = (f: string): Json[] =>
  readFileSync(f, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Json);

function sealOf(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const env = raw as Json;
  const ev = (env.kind === "independently_confirmed_generated" ? env.evidence : env) as Json;
  const tags = ev?.approved_tags as Json | undefined;
  return typeof tags?.question_payload_sha256 === "string" ? tags.question_payload_sha256 : null;
}

async function backup(skills: string[]) {
  const ids = skills.flatMap((s) =>
    jsonl(join(DATA, "final", `${s}.jsonl`)).map((r) => String(r.id))
  );
  if (new Set(ids).size !== ids.length) throw new Error("duplicate ids across final files");
  const rows: Json[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const [{ data: qs, error: e1 }, { data: ks, error: e2 }] = await Promise.all([
      db
        .from("quiz_questions")
        .select("id, explanation_text, hint, explanation_per_choice, updated_at")
        .in("id", chunk),
      db
        .from("answer_key_entries")
        .select("id, question_id, raw_model_response")
        .in("question_id", chunk),
    ]);
    if (e1 || e2) throw new Error((e1 ?? e2)!.message);
    const keys = new Map<string, Json[]>();
    for (const k of ks ?? []) keys.set(k.question_id, [...(keys.get(k.question_id) ?? []), k]);
    for (const q of qs ?? []) {
      const k = keys.get(q.id) ?? [];
      if (k.length > 1) throw new Error(`${q.id}: ${k.length} key entries`);
      rows.push({
        id: q.id,
        explanation_text: q.explanation_text,
        hint: q.hint,
        explanation_per_choice: q.explanation_per_choice,
        updated_at: q.updated_at,
        key_id: k[0]?.id ?? null,
        question_payload_sha256: sealOf(k[0]?.raw_model_response),
        raw_model_response: k[0]?.raw_model_response ?? null,
      });
    }
  }
  if (rows.length !== ids.length) throw new Error(`read ${rows.length} rows for ${ids.length} ids`);
  mkdirSync(join(DATA, "backups"), { recursive: true });
  const file = join(DATA, "backups", `${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  console.log(JSON.stringify({ file, rows: rows.length, ids: ids.length }));
}

async function restore(file: string, only: Set<string> | null) {
  if (!existsSync(file)) throw new Error(`no file ${file}`);
  const rows = jsonl(file).filter((r) => !only || only.has(String(r.id)));
  const tally: Record<string, number> = {};
  for (const r of rows) {
    const { error: e1 } = await db
      .from("quiz_questions")
      .update({
        explanation_text: r.explanation_text,
        hint: r.hint,
        explanation_per_choice: r.explanation_per_choice,
        updated_at: new Date().toISOString(),
      })
      .eq("id", r.id as string);
    let e2 = null;
    if (!e1 && r.key_id)
      ({ error: e2 } = await db
        .from("answer_key_entries")
        .update({ raw_model_response: r.raw_model_response })
        .eq("id", r.key_id as string));
    const k = e1 || e2 ? `error: ${(e1 ?? e2)!.message.slice(0, 120)}` : "restored";
    tally[k] = (tally[k] ?? 0) + 1;
  }
  console.log(JSON.stringify({ file, rows: rows.length, tally }));
}

const ri = args.indexOf("--restore");
const ii = args.indexOf("--ids");
if (ri >= 0) restore(args[ri + 1], ii >= 0 ? new Set(args[ii + 1].split(",")) : null);
else backup(args.filter((a) => !a.startsWith("--")));

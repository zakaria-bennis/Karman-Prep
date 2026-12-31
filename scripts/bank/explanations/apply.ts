/*
 * Explanations pass (2026-11-29): writes passed proposals (final/<skill>.jsonl) to the live bank.
 * DRY RUN BY DEFAULT. NOT RUN TONIGHT: writing to the live bank needs the founder's go-ahead.
 *
 * Built on scripts/bank/publish-explanations.ts (Nov 22), which did the same for the first pass.
 * Per question, with targeted updates only (never a whole row written back):
 *   1. Read the live row and its answer-key entry. Skip it when its explanation or hint is no longer
 *      the one the proposal was written against (old_explanation_sha256 / old_hint_sha256), so a
 *      newer edit is never overwritten.
 *   2. Write explanation_text, hint and explanation_per_choice = null, guarded on updated_at.
 *   3. If the question was sealed (its question_payload_sha256 matched catalogQuestionPayloadHash of
 *      the row), write the new seal and an explanation_replacements record into its evidence,
 *      guarded on the old seal; if that fails, put the old text back. An unsealed question stays
 *      unsealed (never newly admitted to the student pool).
 *   4. Read both back and check the seal against the delivered payload.
 * Figures are NOT written: explanations have no figure column yet (see STATE.md, "Figures").
 *
 *   npx tsx scripts/bank/explanations/apply.ts <skill> [...] [--limit N]          (dry run)
 *   npx tsx scripts/bank/explanations/apply.ts <skill> [...] [--limit N] --write  (writes; founder only)
 * Results go to <KARMAN_BANK_DATA>/explanations/applied/<skill>.jsonl (written runs only).
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  catalogQuestionPayloadHash,
  readCatalogQuestionScope,
} from "../../../src/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "../../../src/types/quiz";

type Json = Record<string, unknown>;
type Final = {
  id: string;
  skill: string;
  status: string;
  explanation: string;
  hint: string;
  old_explanation_sha256: string | null;
  old_hint_sha256: string | null;
};

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const DATA = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "explanations"
);
const args = process.argv.slice(2);
const write = args.includes("--write");
const limitAt = args.indexOf("--limit");
const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : Infinity;
const skills = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--limit");
if (!skills.length) throw new Error("usage: see the header of this file");

function loadEnv(file: string) {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    process.env[m[1]] ??= v;
  }
}
loadEnv(join(process.cwd(), ".env.local"));
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);

const jsonl = <T>(file: string): T[] =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as T)
    : [];
const sha = (t: string | null | undefined) =>
  t == null ? null : createHash("sha256").update(t, "utf8").digest("hex");
const shaJson = (v: unknown) => (v == null ? null : sha(JSON.stringify(v)));

/** The evidence object that holds approved_tags (generated keys nest it under .evidence). */
function evidenceOf(raw: unknown): Json | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const env = raw as Json;
  return env.kind === "independently_confirmed_generated" ? ((env.evidence as Json) ?? null) : env;
}
function sealOf(raw: unknown): string | null {
  const tags = evidenceOf(raw)?.approved_tags as Json | undefined;
  return typeof tags?.question_payload_sha256 === "string" ? tags.question_payload_sha256 : null;
}
const sealPath = (raw: unknown) =>
  (raw as Json)?.kind === "independently_confirmed_generated"
    ? "raw_model_response->evidence->approved_tags->>question_payload_sha256"
    : "raw_model_response->approved_tags->>question_payload_sha256";

async function readLive(id: string) {
  const [{ data: row, error: e1 }, { data: keys, error: e2 }] = await Promise.all([
    db.from("quiz_questions").select("*, answer_choices(*)").eq("id", id).maybeSingle(),
    db
      .from("answer_key_entries")
      .select("id, question_id, raw_model_response")
      .eq("question_id", id),
  ]);
  if (e1 || e2) throw new Error(`read ${id}: ${(e1 ?? e2)!.message}`);
  if (!row) throw new Error(`read ${id}: no row`);
  if ((keys ?? []).length > 1) throw new Error(`read ${id}: ${keys!.length} key entries`);
  return { row: row as QuizQuestionWithChoices & Json, key: (keys ?? [])[0] ?? null };
}

async function applyOne(f: Final): Promise<Json> {
  const { row, key } = await readLive(f.id);
  if (sha(row.explanation_text) !== f.old_explanation_sha256 || sha(row.hint) !== f.old_hint_sha256)
    return { outcome: "skipped: explanation or hint changed since the proposal was written" };
  if (row.explanation_text === f.explanation && row.hint === f.hint)
    return { outcome: "skipped: already applied" };
  const seal = sealOf(key?.raw_model_response);
  const sealedNow = seal !== null && seal === catalogQuestionPayloadHash(row);
  const nextSeal = catalogQuestionPayloadHash({
    ...row,
    explanation_text: f.explanation,
    hint: f.hint,
    explanation_per_choice: null,
  } as QuizQuestionWithChoices);
  if (!write)
    return {
      outcome: sealedNow ? "dry: would replace and reseal" : "dry: would replace (not sealed)",
    };

  const stamp = new Date().toISOString();
  const { data: upd, error: e1 } = await db
    .from("quiz_questions")
    .update({
      explanation_text: f.explanation,
      hint: f.hint,
      explanation_per_choice: null,
      updated_at: stamp,
    })
    .eq("id", f.id)
    .eq("updated_at", row.updated_at as string)
    .select("id");
  if (e1) throw new Error(`update ${f.id}: ${e1.message}`);
  if ((upd ?? []).length !== 1) return { outcome: "skipped: row changed while applying" };

  if (key && evidenceOf(key.raw_model_response)) {
    const raw = structuredClone(key.raw_model_response) as Json;
    const ev = evidenceOf(raw)!;
    ev.explanation_replacements = [
      ...((ev.explanation_replacements as unknown[]) ?? []),
      {
        at: stamp,
        by: "explanations-pass-2026-11-29",
        set: ["explanation_text", "explanation_per_choice", "hint"],
        checks: "method card, writer helper, blind independent checker helper, automatic checks",
        status: f.status,
        explanation_sha256: sha(f.explanation),
        previous_explanation_sha256: sha(row.explanation_text),
        hint_sha256: sha(f.hint),
        previous_hint_sha256: sha(row.hint),
        previous_explanation_per_choice_sha256: shaJson(row.explanation_per_choice),
        previous_question_payload_sha256: seal,
        resealed: sealedNow,
      },
    ];
    if (sealedNow) (ev.approved_tags as Json).question_payload_sha256 = nextSeal;
    let q = db.from("answer_key_entries").update({ raw_model_response: raw }).eq("id", key.id);
    if (seal) q = q.filter(sealPath(key.raw_model_response), "eq", seal);
    const { data: kupd, error: e2 } = await q.select("id");
    if (e2 || (kupd ?? []).length !== 1) {
      await db
        .from("quiz_questions")
        .update({
          explanation_text: row.explanation_text,
          hint: row.hint,
          explanation_per_choice: row.explanation_per_choice,
          updated_at: new Date().toISOString(),
        })
        .eq("id", f.id)
        .eq("updated_at", stamp);
      return { outcome: `reverted: evidence write failed${e2 ? ` (${e2.message})` : ""}` };
    }
  }

  const after = await readLive(f.id);
  const ok =
    after.row.explanation_text === f.explanation &&
    after.row.hint === f.hint &&
    after.row.explanation_per_choice === null;
  let sealOk = true;
  if (sealedNow) {
    sealOk = sealOf(after.key?.raw_model_response) === catalogQuestionPayloadHash(after.row);
    try {
      readCatalogQuestionScope(after.key?.raw_model_response);
    } catch {
      sealOk = false;
    }
  }
  return {
    outcome: ok && sealOk ? "replaced" : "replaced but the readback differs",
    sealed: sealedNow,
    previous_seal: seal,
    new_seal: sealedNow ? nextSeal : seal,
  };
}

async function main() {
  const tally: Record<string, number> = {};
  for (const skill of skills) {
    const todo = jsonl<Final>(join(DATA, "final", `${skill}.jsonl`)).slice(0, limit);
    console.log(`${skill}: ${todo.length} proposals${write ? "" : " (dry run)"}`);
    if (write) mkdirSync(join(DATA, "applied"), { recursive: true });
    const queue = [...todo];
    const worker = async () => {
      for (;;) {
        const f = queue.shift();
        if (!f) return;
        let result: Json;
        try {
          result = await applyOne(f);
        } catch (e) {
          result = { outcome: `error: ${(e as Error).message.slice(0, 200)}` };
        }
        const k = String(result.outcome);
        tally[k] = (tally[k] ?? 0) + 1;
        if (write)
          appendFileSync(
            join(DATA, "applied", `${skill}.jsonl`),
            JSON.stringify({ id: f.id, at: new Date().toISOString(), ...result }) + "\n"
          );
      }
    };
    await Promise.all(Array.from({ length: 4 }, worker));
  }
  console.log(JSON.stringify(tally, null, 1));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

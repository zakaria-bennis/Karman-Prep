/*
 * Fixes job (founder go-ahead 2026-11-29): writes what both readers agreed on (agreed.json from
 * agree.py) to the live bank. DRY RUN BY DEFAULT.
 *   text fixes  find-and-replace edits on the question's text fields, choice texts, explanation and
 *               hint; resealed exactly as the explanations apply step does (catalogQuestionPayloadHash),
 *               with a text_fixes record in the key entry's evidence
 *   hides       a same-item duplicate is hidden through the admin's own flag path
 *               (import_status = needs_review makes is_live false; the admin's accept restores it)
 *   moves       question_skills72.skill_id, guarded on the current skill
 *
 *   npx tsx --env-file=<env> scripts/bank/fixes/apply-fixes.ts --backup        (read only: backup file)
 *   npx tsx --env-file=<env> scripts/bank/fixes/apply-fixes.ts [--only text|hides|moves]   (dry run)
 *   npx tsx --env-file=<env> scripts/bank/fixes/apply-fixes.ts [--only ...] --write
 *   npx tsx --env-file=<env> scripts/bank/fixes/apply-fixes.ts --restore <backup.jsonl> [--ids a,b]
 * Written results go to <KARMAN_BANK_DATA>/fixes/applied.jsonl.
 */
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import {
  catalogQuestionPayloadHash,
  readCatalogQuestionScope,
} from "../../../src/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "../../../src/types/quiz";

type Json = Record<string, unknown>;
type Edit = { field: string; letter?: string; old: string; new: string };
type Choice = { id: string; letter: string; choice_text: string | null };
type Row = QuizQuestionWithChoices & Json & { answer_choices: Choice[] };

// Real question text stays out of this public repository: data lives outside it (KARMAN_BANK_DATA).
const F = join(
  process.env.KARMAN_BANK_DATA ??
    join(homedir(), "Karman-Prep-bank-fixes-2026-12-01", "explanations-data"),
  "fixes"
);
const TEXT = [
  "passage_intro",
  "passage",
  "passage_a",
  "passage_b",
  "question_text",
  "explanation_text",
  "hint",
];
const args = process.argv.slice(2);
const write = args.includes("--write");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const sha = (t: string | null | undefined) =>
  t == null ? null : createHash("sha256").update(t, "utf8").digest("hex");
const agreed = JSON.parse(readFileSync(`${F}/agreed.json`, "utf8")) as {
  text_fixes: { id: string; edits: Edit[]; reason: string }[];
  hides: { id: string; keep: string; reason: string }[];
  moves: { id: string; current_skill: string; proposed_skill: string; reason: string }[];
};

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
  const [{ data: row, error: e1 }, { data: keys, error: e2 }, { data: sk, error: e3 }] =
    await Promise.all([
      db.from("quiz_questions").select("*, answer_choices(*)").eq("id", id).maybeSingle(),
      db
        .from("answer_key_entries")
        .select("id, question_id, raw_model_response")
        .eq("question_id", id),
      db.from("question_skills72").select("*").eq("question_id", id).maybeSingle(),
    ]);
  if (e1 || e2 || e3) throw new Error(`read ${id}: ${(e1 ?? e2 ?? e3)!.message}`);
  if (!row) throw new Error(`read ${id}: no row`);
  if ((keys ?? []).length > 1) throw new Error(`read ${id}: ${keys!.length} key entries`);
  return { row: row as Row, key: (keys ?? [])[0] ?? null, skill: sk as Json | null };
}

function applyEdits(row: Row, edits: Edit[]) {
  const fields: Record<string, string | null> = {};
  for (const k of TEXT) fields[k] = (row[k] as string | null) ?? null;
  const choices = new Map<string, string | null>(
    row.answer_choices.map((c) => [c.letter as string, c.choice_text])
  );
  for (const e of edits) {
    const cur = e.field === "choice" ? choices.get(e.letter!) : fields[e.field];
    if (cur == null || cur.split(e.old).length !== 2)
      throw new Error(`old text not found exactly once in ${e.field}${e.letter ?? ""}`);
    const next = cur.replace(e.old, () => e.new);
    if (e.field === "choice") choices.set(e.letter!, next);
    else fields[e.field] = next;
  }
  const changedFields = Object.fromEntries(Object.entries(fields).filter(([k, v]) => v !== row[k]));
  const changedChoices = row.answer_choices
    .filter((c) => choices.get(c.letter) !== c.choice_text)
    .map((c) => ({ ...c, next: choices.get(c.letter)! }));
  return { changedFields, changedChoices };
}

async function textFix(f: { id: string; edits: Edit[]; reason: string }): Promise<Json> {
  const { row, key } = await readLive(f.id);
  const { changedFields, changedChoices } = applyEdits(row, f.edits);
  if (!Object.keys(changedFields).length && !changedChoices.length)
    return { outcome: "skipped: nothing to change" };
  const seal = sealOf(key?.raw_model_response);
  const sealedNow = seal !== null && seal === catalogQuestionPayloadHash(row);
  const nextRow = {
    ...row,
    ...changedFields,
    answer_choices: row.answer_choices.map((c) => {
      const ch = changedChoices.find((x) => x.id === c.id);
      return ch ? { ...c, choice_text: ch.next } : c;
    }),
  } as Row;
  const nextSeal = catalogQuestionPayloadHash(nextRow);
  const summary = {
    fields: Object.keys(changedFields),
    choices: changedChoices.map((c) => c.letter),
    sealed: sealedNow,
  };
  if (!write) return { outcome: "dry: would fix", ...summary };

  const stamp = new Date().toISOString();
  const { data: upd, error: e1 } = await db
    .from("quiz_questions")
    .update({ ...changedFields, updated_at: stamp })
    .eq("id", f.id)
    .eq("updated_at", row.updated_at as string)
    .select("id");
  if (e1) throw new Error(`update ${f.id}: ${e1.message}`);
  if ((upd ?? []).length !== 1) return { outcome: "skipped: row changed while applying" };
  for (const c of changedChoices) {
    const { data: cu, error } = await db
      .from("answer_choices")
      .update({ choice_text: c.next })
      .eq("id", c.id)
      .eq("choice_text", c.choice_text as string)
      .select("id");
    if (error || (cu ?? []).length !== 1)
      return {
        outcome: `STOP: choice ${c.letter} write failed after the question was written`,
        ...summary,
      };
  }
  if (key && evidenceOf(key.raw_model_response)) {
    const raw = structuredClone(key.raw_model_response) as Json;
    const ev = evidenceOf(raw)!;
    ev.text_fixes = [
      ...((ev.text_fixes as unknown[]) ?? []),
      {
        at: stamp,
        by: "fixes-2026-11-29",
        checks: "two independent readers agreed on the corrected text; quotes rechecked",
        reason: f.reason.slice(0, 200),
        fields: Object.keys(changedFields),
        choices: changedChoices.map((c) => c.letter),
        previous: Object.fromEntries(
          Object.keys(changedFields).map((k) => [k, sha(row[k] as string | null)])
        ),
        previous_choices: Object.fromEntries(
          changedChoices.map((c) => [c.letter, sha(c.choice_text)])
        ),
        previous_question_payload_sha256: seal,
        resealed: sealedNow,
      },
    ];
    if (sealedNow) (ev.approved_tags as Json).question_payload_sha256 = nextSeal;
    let q = db.from("answer_key_entries").update({ raw_model_response: raw }).eq("id", key.id);
    if (seal) q = q.filter(sealPath(key.raw_model_response), "eq", seal);
    const { data: kupd, error: e2 } = await q.select("id");
    if (e2 || (kupd ?? []).length !== 1)
      return { outcome: `STOP: evidence write failed${e2 ? ` (${e2.message})` : ""}`, ...summary };
  }
  const after = await readLive(f.id);
  const same =
    Object.entries(changedFields).every(([k, v]) => after.row[k] === v) &&
    changedChoices.every(
      (c) => after.row.answer_choices.find((x) => x.id === c.id)?.choice_text === c.next
    );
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
    outcome: same && sealOk ? "fixed" : "STOP: readback differs",
    ...summary,
    new_seal: sealedNow ? nextSeal : seal,
  };
}

async function hide(h: { id: string; keep: string; reason: string }): Promise<Json> {
  const [{ row }, kept] = await Promise.all([readLive(h.id), readLive(h.keep)]);
  if (!kept.row.is_live) return { outcome: "skipped: the question to keep is not live" };
  if (!row.is_live) return { outcome: "skipped: already hidden" };
  if (!write) return { outcome: "dry: would hide" };
  const { data, error } = await db
    .from("quiz_questions")
    .update({
      import_status: "needs_review",
      import_flag_type: "partial_emit",
      import_flag_reason:
        `fixes 2026-11-29: same item as ${h.keep} (two readers agreed); hidden, not deleted. ${h.reason}`.slice(
          0,
          480
        ),
      updated_at: new Date().toISOString(),
    })
    .eq("id", h.id)
    .eq("is_live", true)
    .select("id, is_live");
  if (error) throw new Error(error.message);
  return {
    outcome:
      data?.length === 1 && data[0].is_live === false ? "hidden" : "STOP: hide readback differs",
  };
}

async function move(m: {
  id: string;
  current_skill: string;
  proposed_skill: string;
}): Promise<Json> {
  const { skill } = await readLive(m.id);
  if (!skill || skill.skill_id !== m.current_skill)
    return { outcome: "skipped: skill changed since the readers" };
  if (!write) return { outcome: "dry: would move" };
  const { data, error } = await db
    .from("question_skills72")
    .update({ skill_id: m.proposed_skill })
    .eq("question_id", m.id)
    .eq("skill_id", m.current_skill)
    .select("question_id, skill_id");
  if (error) throw new Error(error.message);
  return {
    outcome:
      data?.length === 1 && data[0].skill_id === m.proposed_skill
        ? "moved"
        : "STOP: move readback differs",
  };
}

function touchedIds() {
  return [
    ...new Set([
      ...agreed.text_fixes.map((x) => x.id),
      ...agreed.hides.flatMap((x) => [x.id]),
      ...agreed.moves.map((x) => x.id),
    ]),
  ];
}

async function backup() {
  const ids = touchedIds();
  const rows: Json[] = [];
  for (const id of ids) {
    const { row, key, skill } = await readLive(id);
    rows.push({
      id,
      fields: Object.fromEntries(
        [
          ...TEXT,
          "explanation_per_choice",
          "import_status",
          "import_flag_type",
          "import_flag_reason",
          "updated_at",
        ].map((k) => [k, row[k]])
      ),
      is_live: row.is_live,
      choices: row.answer_choices.map((c) => ({
        id: c.id,
        letter: c.letter,
        choice_text: c.choice_text,
      })),
      key_id: key?.id ?? null,
      raw_model_response: key?.raw_model_response ?? null,
      skill72: skill,
    });
  }
  mkdirSync(`${F}/backups`, { recursive: true });
  const file = `${F}/backups/${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`;
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  console.log(JSON.stringify({ file, rows: rows.length, ids: ids.length }));
}

async function restore(file: string, ids: Set<string> | null) {
  const rows = readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Json);
  const tally: Record<string, number> = {};
  for (const r of rows.filter((x) => !ids || ids.has(String(x.id)))) {
    const f = { ...(r.fields as Json), updated_at: new Date().toISOString() };
    const errs: string[] = [];
    const { error: e1 } = await db
      .from("quiz_questions")
      .update(f)
      .eq("id", r.id as string);
    if (e1) errs.push(e1.message);
    for (const c of r.choices as Choice[]) {
      const { error } = await db
        .from("answer_choices")
        .update({ choice_text: c.choice_text })
        .eq("id", c.id);
      if (error) errs.push(error.message);
    }
    if (r.key_id) {
      const { error } = await db
        .from("answer_key_entries")
        .update({ raw_model_response: r.raw_model_response })
        .eq("id", r.key_id as string);
      if (error) errs.push(error.message);
    }
    const sk = r.skill72 as Json | null;
    if (sk) {
      const { error } = await db
        .from("question_skills72")
        .update({ skill_id: sk.skill_id })
        .eq("question_id", r.id as string);
      if (error) errs.push(error.message);
    }
    const k = errs.length ? `error: ${errs[0].slice(0, 100)}` : "restored";
    tally[k] = (tally[k] ?? 0) + 1;
  }
  console.log(JSON.stringify({ file, tally }));
}

async function main() {
  if (args.includes("--backup")) return backup();
  if (args.includes("--restore")) {
    const ii = args.indexOf("--ids");
    return restore(
      args[args.indexOf("--restore") + 1],
      ii >= 0 ? new Set(args[ii + 1].split(",")) : null
    );
  }
  const jobs: [string, Json, () => Promise<Json>][] = [];
  if (!only || only === "text")
    for (const f of agreed.text_fixes) jobs.push(["text", { id: f.id }, () => textFix(f)]);
  if (!only || only === "hides")
    for (const h of agreed.hides) jobs.push(["hide", { id: h.id, keep: h.keep }, () => hide(h)]);
  if (!only || only === "moves")
    for (const m of agreed.moves)
      jobs.push(["move", { id: m.id, to: m.proposed_skill }, () => move(m)]);
  const tally: Record<string, number> = {};
  for (const [kind, info, run] of jobs) {
    let res: Json;
    try {
      res = await run();
    } catch (e) {
      res = { outcome: `STOP: ${(e as Error).message.slice(0, 200)}` };
    }
    const k = `${kind}: ${res.outcome}`;
    tally[k] = (tally[k] ?? 0) + 1;
    if (write)
      appendFileSync(
        `${F}/applied.jsonl`,
        JSON.stringify({ kind, ...info, at: new Date().toISOString(), ...res }) + "\n"
      );
    if (String(res.outcome).startsWith("STOP")) {
      console.log(JSON.stringify({ stopped_at: info, ...res }));
      break;
    }
  }
  console.log(JSON.stringify(tally, null, 1));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

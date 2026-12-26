/*
 * Karman bank release, prepared 2026-12-01. This script is text-free; the plan and backups it reads and
 * writes hold real question text and stay OUTSIDE the public repo. NOT approved yet: --apply refuses to run without --approved "<the founder's words>".
 *
 * What it does, for every row in plan.json (built by build-plan.py from two independent readers and, for
 * repairs, a blind solver who matched the key):
 *   - backs up every row it will touch to backups/backup-<timestamp>.json FIRST (both modes)
 *   - refuses a row whose current text, hold state, seal or tag no longer matches the plan's "before"
 *   - refuses a row that would not pass the practice gates after the change (review record, seal,
 *     domain, cluster, pool, origin)
 *   - DRY RUN by default: prints, per row, the id, each field and a short before -> after
 *   - --apply: 1) writes the repair and reseals while the row is still hidden, 2) writes the 72-skill
 *     tag, 3) lifts the hold last (import_status ok, publish_ready, archived_at null), then reads back
 * It never creates a review record: only rows that already carry a valid, publication-allowed record
 * are in the plan. It never touches pool = 'test' or 'tryout', generated rows or exam forms.
 *
 * Run from the repo root; the plan, backups and logs live in BANK_RELEASE_DIR, outside the repo:
 *   npx tsx --env-file=/Users/zakariabennis/Karman-Prep/.env.local scripts/bank/release/apply.ts            (dry run)
 *   ... --apply --approved "<founder's words>"       (writes)
 *   ... --only id1,id2 | --skip id1,id2              (id prefixes are fine)
 *   ... --restore backups/backup-<ts>.json [--ids a,b]
 */
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import {
  catalogQuestionPayloadHash,
  readCatalogQuestionScope,
} from "@/lib/question-bank/catalog-question-scope";
import { clusterLabelsForDomain, type SATDomain } from "@/lib/question-bank/taxonomy";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Change = { before: unknown; after: unknown };
type PlanRow = {
  id: string;
  group: "as_is" | "repair";
  note: string;
  skill72: string;
  readers: { a: string; b: string; confidence: number };
  fields: Record<string, Change>; // quiz_questions text columns
  choices: Record<string, Change & { letter: string }>; // by answer_choices.id
  hold: {
    import_status: string;
    publish_status: string;
    import_flag_type: string | null;
    import_flag_reason: string | null;
    archived: boolean;
  };
};

const D =
  process.env.BANK_RELEASE_DIR ?? "/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01";
const RUN = "bank-release-2026-12-01";
const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  }
);
const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const APPLY = args.includes("--apply");
const APPROVED = arg("--approved");
const sha = (t: unknown) =>
  t == null
    ? null
    : createHash("sha256")
        .update(typeof t === "string" ? t : JSON.stringify(t), "utf8")
        .digest("hex");
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const short = (v: unknown) => {
  const s = v == null ? "(empty)" : typeof v === "string" ? v : JSON.stringify(v);
  const one = s.replace(/\n/g, "⏎");
  return one.length > 90 ? one.slice(0, 87) + "..." : one;
};
const BACKUP_FIELDS = [
  "passage_intro",
  "passage",
  "passage_a",
  "passage_b",
  "question_text",
  "figure_kind",
  "figure_table_data",
  "correct_answer",
  "explanation_text",
  "explanation_per_choice",
  "hint",
  "import_status",
  "publish_status",
  "archived_at",
  "import_flag_type",
  "import_flag_reason",
  "pool",
  "updated_at",
];

function evidenceOf(raw: unknown): Json | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const env = raw as Json;
  return env.kind === "independently_confirmed_generated" ? (env.evidence ?? null) : env;
}
const sealOf = (raw: unknown): string | null => {
  const s = evidenceOf(raw)?.approved_tags?.question_payload_sha256;
  return typeof s === "string" ? s : null;
};
const sealPath = (raw: unknown) =>
  (raw as Json)?.kind === "independently_confirmed_generated"
    ? "raw_model_response->evidence->approved_tags->>question_payload_sha256"
    : "raw_model_response->approved_tags->>question_payload_sha256";

async function readLive(id: string) {
  const [
    { data: row, error: e1 },
    { data: keys, error: e2 },
    { data: skill, error: e3 },
    { count: inForm, error: e4 },
  ] = await Promise.all([
    db.from("quiz_questions").select("*, answer_choices(*)").eq("id", id).maybeSingle(),
    db.from("answer_key_entries").select("id, raw_model_response").eq("question_id", id),
    db.from("question_skills72").select("*").eq("question_id", id).maybeSingle(),
    db
      .from("exam_form_items")
      .select("question_id", { count: "exact", head: true })
      .eq("question_id", id),
  ]);
  if (e1 || e2 || e3 || e4) throw new Error(`read ${id}: ${(e1 ?? e2 ?? e3 ?? e4)?.message}`);
  if (!row) throw new Error(`read ${id}: no row`);
  return {
    row: row as Json,
    keys: (keys ?? []) as Json[],
    key: (keys ?? [])[0] ?? null,
    skill: skill as Json | null,
    inForm: inForm ?? 0,
  };
}
type Live = Awaited<ReturnType<typeof readLive>>;

const nextRowOf = (p: PlanRow, row: Json): Json => ({
  ...row,
  ...Object.fromEntries(Object.entries(p.fields).map(([f, c]) => [f, c.after])),
  answer_choices: row.answer_choices.map((c: Json) =>
    p.choices[c.id] ? { ...c, choice_text: p.choices[c.id].after } : c
  ),
});

/** Every reason this row must not be written: the live row moved, or it would not reach practice. */
function refusals(p: PlanRow, live: Live): string[] {
  const out: string[] = [];
  const { row, key } = live;
  for (const [f, c] of Object.entries(p.fields))
    if (!same(row[f], c.before)) out.push(`field ${f} changed`);
  for (const [cid, c] of Object.entries(p.choices)) {
    const ch = row.answer_choices.find((x: Json) => x.id === cid);
    if (!ch || !same(ch.choice_text, c.before)) out.push(`choice ${c.letter} changed`);
  }
  if (row.is_live) out.push("already live");
  if (row.origin !== "original") out.push("not an original question");
  if ((row.pool ?? "practice") !== "practice") out.push(`pool is ${row.pool}`);
  if (live.inForm) out.push("sits in an exam form");
  if (
    row.import_status !== p.hold.import_status ||
    row.publish_status !== p.hold.publish_status ||
    !same(row.import_flag_reason, p.hold.import_flag_reason) ||
    !!row.archived_at !== p.hold.archived
  )
    out.push("hold state changed");
  if (live.skill) out.push(`already tagged ${live.skill.skill_id}`);
  if (live.keys.length !== 1) out.push(`${live.keys.length} key entries`);
  if (!key) return out;
  try {
    const scope = readCatalogQuestionScope(key.raw_model_response);
    if (!scope.publicationAllowed) out.push("review record is private");
    if (scope.tags.question_payload_sha256 !== catalogQuestionPayloadHash(row as never))
      out.push("seal does not match the row");
    if (row.subject !== scope.skill.subject || row.domain !== scope.skill.domainId)
      out.push("subject or domain differs from the review record");
    if (!clusterLabelsForDomain(scope.skill.domainId as SATDomain).includes(row.topic_cluster))
      out.push("topic cluster differs");
    if ((scope.skill.subject === "math") !== p.skill72.startsWith("m-"))
      out.push("72-skill is in the other section");
  } catch (e) {
    out.push(`review record: ${(e as Error).message}`);
  }
  if (!(row.difficulty_level >= 1 && row.difficulty_level <= 7)) out.push("no difficulty level");
  return out;
}

async function backup(plan: PlanRow[]) {
  mkdirSync(`${D}/backups`, { recursive: true });
  const rows: Json[] = [];
  for (const p of plan) {
    const { row, key, skill } = await readLive(p.id);
    rows.push({
      id: p.id,
      fields: Object.fromEntries(BACKUP_FIELDS.map((k) => [k, row[k]])),
      is_live: row.is_live,
      choices: row.answer_choices.map((c: Json) => ({
        id: c.id,
        letter: c.letter,
        choice_text: c.choice_text,
      })),
      key_id: key?.id ?? null,
      raw_model_response: key?.raw_model_response ?? null,
      skill72: skill,
    });
  }
  const file = `${D}/backups/backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(rows, null, 1));
  return { file, rows: rows.length };
}

async function applyRow(p: PlanRow, live: Live): Promise<string> {
  const { row, key } = live;
  const stamp = new Date().toISOString();
  const seal = sealOf(key.raw_model_response)!;
  const textChange = Object.keys(p.fields).length > 0 || Object.keys(p.choices).length > 0;
  // 1) repair and reseal while the row is still hidden
  if (textChange) {
    const nextSeal = catalogQuestionPayloadHash(nextRowOf(p, row) as never);
    if (Object.keys(p.fields).length) {
      const { data, error } = await db
        .from("quiz_questions")
        .update({
          ...Object.fromEntries(Object.entries(p.fields).map(([f, c]) => [f, c.after])),
          updated_at: stamp,
        })
        .eq("id", p.id)
        .eq("updated_at", row.updated_at)
        .select("id");
      if (error || data?.length !== 1)
        return `STOP: question write failed (${error?.message ?? "row changed"})`;
    }
    for (const [cid, c] of Object.entries(p.choices)) {
      const { data, error } = await db
        .from("answer_choices")
        .update({ choice_text: c.after })
        .eq("id", cid)
        .eq("choice_text", c.before)
        .select("id");
      if (error || data?.length !== 1) return `STOP: choice ${c.letter} write failed`;
    }
    const raw = structuredClone(key.raw_model_response);
    const ev = evidenceOf(raw)!;
    ev.bank_release_2026_12_01 = [
      ...(ev.bank_release_2026_12_01 ?? []),
      {
        at: stamp,
        group: p.group,
        approved: APPROVED,
        note: p.note.slice(0, 200),
        fields: Object.keys(p.fields),
        choices: Object.values(p.choices).map((c) => c.letter),
        previous: Object.fromEntries(Object.entries(p.fields).map(([f, c]) => [f, sha(c.before)])),
        previous_choices: Object.fromEntries(
          Object.values(p.choices).map((c) => [c.letter, sha(c.before)])
        ),
        previous_question_payload_sha256: seal,
      },
    ];
    ev.approved_tags.question_payload_sha256 = nextSeal;
    const { data, error } = await db
      .from("answer_key_entries")
      .update({ raw_model_response: raw })
      .eq("id", key.id)
      .filter(sealPath(key.raw_model_response), "eq", seal)
      .select("id");
    if (error || data?.length !== 1)
      return `STOP: seal write failed (${error?.message ?? "seal changed"})`;
    const mid = await readLive(p.id);
    if (sealOf(mid.key?.raw_model_response) !== catalogQuestionPayloadHash(mid.row as never))
      return "STOP: reseal does not match the row";
  }
  // 2) the 72-skill tag (two readers agreed)
  {
    const { error } = await db.from("question_skills72").insert({
      question_id: p.id,
      skill_id: p.skill72,
      confidence: Math.max(0, Math.min(1, p.readers.confidence)),
      decided_by: "agreed",
      classifier_a: p.readers.a,
      classifier_b: p.readers.b,
      judge: null,
      poor_fit: false,
      reason: null,
      run: RUN,
      tagged_at: stamp,
    });
    if (error) return `STOP: tag write failed (${error.message})`;
  }
  // 3) lift the hold last
  {
    const { data, error } = await db
      .from("quiz_questions")
      .update({
        import_status: "ok",
        publish_status: "publish_ready",
        archived_at: null,
        import_flag_type: null,
        import_flag_reason: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", p.id)
      .eq("is_live", false)
      .eq("pool", "practice")
      .select("is_live");
    if (error || data?.[0]?.is_live !== true)
      return `STOP: release failed (${error?.message ?? "row changed"})`;
  }
  const after = await readLive(p.id);
  const fieldsOk = Object.entries(p.fields).every(([f, c]) => same(after.row[f], c.after));
  const choicesOk = Object.entries(p.choices).every(([cid, c]) =>
    same(after.row.answer_choices.find((x: Json) => x.id === cid)?.choice_text, c.after)
  );
  let gateOk = after.row.is_live === true && after.skill?.skill_id === p.skill72;
  try {
    const scope = readCatalogQuestionScope(after.key?.raw_model_response);
    gateOk &&=
      scope.publicationAllowed &&
      scope.tags.question_payload_sha256 === catalogQuestionPayloadHash(after.row as never);
  } catch {
    gateOk = false;
  }
  return fieldsOk && choicesOk && gateOk ? "written" : "STOP: read back differs";
}

async function restore(file: string, only: Set<string> | null) {
  const rows: Json[] = JSON.parse(
    readFileSync(file.startsWith("/") ? file : `${D}/${file}`, "utf8")
  );
  for (const r of rows.filter((x) => !only || only.has(x.id))) {
    const errs: string[] = [];
    const { updated_at: _u, ...fields } = r.fields;
    void _u;
    // hide first (the backup's hold state), then put the text, key record and tag back
    const e1 = (
      await db
        .from("quiz_questions")
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", r.id)
    ).error;
    if (e1) errs.push(e1.message);
    for (const c of r.choices) {
      const e = (
        await db.from("answer_choices").update({ choice_text: c.choice_text }).eq("id", c.id)
      ).error;
      if (e) errs.push(e.message);
    }
    if (r.key_id) {
      const e = (
        await db
          .from("answer_key_entries")
          .update({ raw_model_response: r.raw_model_response })
          .eq("id", r.key_id)
      ).error;
      if (e) errs.push(e.message);
    }
    const e = r.skill72
      ? (await db.from("question_skills72").upsert(r.skill72, { onConflict: "question_id" })).error
      : (await db.from("question_skills72").delete().eq("question_id", r.id).eq("run", RUN)).error;
    if (e) errs.push(e.message);
    console.log(`${r.id} ${errs.length ? "ERROR " + errs[0] : "restored"}`);
  }
}

async function main() {
  if (args.includes("--restore")) {
    const ids = arg("--ids");
    return restore(arg("--restore")!, ids ? new Set(ids.split(",")) : null);
  }
  if (APPLY && !APPROVED)
    throw new Error('refused: --apply needs --approved "<the founder\'s words>"');
  const skip = (arg("--skip") ?? "").split(",").filter(Boolean);
  const only = (arg("--only") ?? "").split(",").filter(Boolean);
  const plan: PlanRow[] = (JSON.parse(readFileSync(`${D}/plan.json`, "utf8")) as PlanRow[]).filter(
    (p) =>
      !skip.some((s) => p.id.startsWith(s)) &&
      (!only.length || only.some((s) => p.id.startsWith(s)))
  );
  const bk = await backup(plan);
  console.log(
    `${APPLY ? "APPLY" : "DRY RUN"}: ${plan.length} rows in the plan. Backup of every row touched: ${bk.file} (${bk.rows} rows)\n`
  );
  const tally: Record<string, Record<string, number>> = {};
  const bySkill: Record<string, number> = {};
  const log = `${D}/applied-${new Date().toISOString().slice(0, 10)}.jsonl`;
  for (const p of plan) {
    const live = await readLive(p.id);
    const bad = refusals(p, live);
    let outcome: string;
    console.log(
      `${p.id}  [${p.group}] -> ${p.skill72}  level ${live.row.difficulty_level}  ${p.note}`
    );
    console.log(
      `    hold now: ${live.row.import_status} / ${live.row.publish_status}${live.row.archived_at ? " / archived" : ""} / ${short(live.row.import_flag_reason)}`
    );
    for (const [f, c] of Object.entries(p.fields))
      console.log(`    ${f}: ${short(c.before)}\n      -> ${short(c.after)}`);
    for (const c of Object.values(p.choices))
      console.log(`    choice ${c.letter}: ${short(c.before)}\n      -> ${short(c.after)}`);
    if (bad.length) outcome = `REFUSED: ${bad.join("; ")}`;
    else if (!APPLY) outcome = "would write";
    else outcome = await applyRow(p, live);
    console.log(`    => ${outcome}\n`);
    const head = outcome.split(":")[0];
    (tally[p.group] ??= {})[head] = ((tally[p.group] ?? {})[head] ?? 0) + 1;
    if (!bad.length) bySkill[p.skill72] = (bySkill[p.skill72] ?? 0) + 1;
    if (APPLY)
      appendFileSync(
        log,
        JSON.stringify({ id: p.id, group: p.group, at: new Date().toISOString(), outcome }) + "\n"
      );
    if (outcome.startsWith("STOP")) break;
  }
  console.log(
    JSON.stringify(
      {
        mode: APPLY ? "apply" : "dry run",
        backup: bk.file,
        tally,
        added_to_practice_by_skill: bySkill,
      },
      null,
      1
    )
  );
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

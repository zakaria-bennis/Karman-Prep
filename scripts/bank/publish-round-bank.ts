/*
 * The bank behind publish-round.ts: its reads, its guarded writes, and the question every batch ends on, asked
 * with the app's own readers: is each question still given to students?
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sealOf, type Json, type Key, type Live } from "./publish-round-core";
import type { Store } from "./publish-round-write";

/** A request that nobody answers ends after this long (seen on Dec 25: a read hung for minutes). The
 *  database itself gives up on a statement after 8 seconds, so a write whose answer never came has gone
 *  through or been dropped by then, and publish-round-write.ts reads which. */
const ANSWER_MS = 25_000;
function limitWaiting(): void {
  const ask = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const limit = AbortSignal.timeout(ANSWER_MS);
    return ask(input, {
      ...init,
      signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit,
    });
  };
}

export function connect(): SupabaseClient {
  limitWaiting();
  for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) process.env[m[1]] ??= m[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

/** Between two reads: the live site reads the same small database. On Dec 25 it stopped answering after
 *  three dry runs over the whole bank, so reads are few, small, one after the other, and end at the first
 *  sign that the bank is slow. */
const BREATH = 1500;
const SLOW_MS = 5000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
export class SlowBank extends Error {}
export async function unhurried<T>(read: () => PromiseLike<T>): Promise<T> {
  const from = Date.now();
  const got = await read();
  const took = Date.now() - from;
  if (took > SLOW_MS) throw new SlowBank(`the bank is slow (${took} ms for one read): stopped`);
  return got;
}
type Answer<T> = { data: T | null; error: { message: string } | null };
/** A large read may be asked a second time, not more. The read of one question that is being written
 *  (`patient`) is asked four times and may be slow: what is stored has to be known. A write is never sent
 *  again without looking first (publish-round-write.ts). */
async function again<T>(ask: () => PromiseLike<Answer<T>>, patient = false) {
  for (let attempt = 1; ; attempt++) {
    const { data, error } = await (patient ? ask() : unhurried(ask));
    if (!error && data) return data;
    if (attempt === (patient ? 4 : 2))
      throw new Error(`read: ${error?.message ?? "nothing came back"}`);
    await pause(BREATH * attempt);
  }
}

/** The same for the app's own readers, which throw. */
async function patiently(read: () => Promise<void>): Promise<void> {
  await pause(BREATH);
  try {
    return await unhurried(read);
  } catch (e) {
    if (e instanceof SlowBank) throw e;
    await pause(2 * BREATH);
    return unhurried(read);
  }
}

/** Questions with their choices (by letter) and their answer key entries. */
export async function readLive(
  db: SupabaseClient,
  ids: readonly string[],
  patient = false
): Promise<Map<string, Live>> {
  const out = new Map<string, Live>();
  for (let i = 0; i < ids.length; i += 60) {
    if (i) await pause(BREATH);
    const some = ids.slice(i, i + 60);
    const rows = await again<Json[]>(
      () => db.from("quiz_questions").select("*, answer_choices(*)").in("id", some),
      patient
    );
    const keys = await again<(Key & { question_id: string })[]>(
      () =>
        db
          .from("answer_key_entries")
          .select("id, question_id, raw_model_response")
          .in("question_id", some)
          .order("id"),
      patient
    );
    for (const { answer_choices, ...row } of rows)
      out.set(String(row.id), {
        row,
        choices: (answer_choices as Json[]).sort((a, b) =>
          String(a.letter).localeCompare(String(b.letter))
        ),
        keys: keys
          .filter((k) => k.question_id === row.id)
          .map(({ id, raw_model_response }) => ({ id, raw_model_response })),
      });
  }
  return out;
}

const count = ({ data, error }: { data: unknown[] | null; error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
};
/** The longest old value that is sent along as a guard: a request line has its limits. */
const GUARD = 3000;

export function bankStore(db: SupabaseClient): Store {
  return {
    async read(id) {
      const live = (await readLive(db, [id], true)).get(id);
      if (!live) throw new Error("not in the bank");
      return live;
    },
    async row(id, set, updatedAt) {
      const q = db
        .from("quiz_questions")
        .update({ ...set, updated_at: new Date().toISOString() })
        .eq("id", id);
      return count(
        await (
          updatedAt == null ? q.is("updated_at", null) : q.eq("updated_at", String(updatedAt))
        ).select("id")
      );
    },
    async choice(id, set, old) {
      let q = db.from("answer_choices").update(set).eq("id", id);
      for (const [k, v] of Object.entries(old)) {
        const text = typeof v === "string" ? v : JSON.stringify(v);
        if (v === null) q = q.is(k, null);
        else if (text.length < GUARD) q = q.filter(k, "eq", text);
      }
      return count(await q.select("id"));
    },
    async key(old, next) {
      const raw = old.raw_model_response as Json | null;
      const nested = raw?.kind === "independently_confirmed_generated";
      const at = `raw_model_response${nested ? "->evidence" : ""}`;
      const evidence = (nested ? raw?.evidence : raw) as Json | null;
      const list = evidence?.numeric_answer_set as Json | undefined;
      let q = db
        .from("answer_key_entries")
        .update({ raw_model_response: next.raw_model_response })
        .eq("id", old.id);
      const seal = sealOf(raw);
      if (seal) q = q.filter(`${at}->approved_tags->>question_payload_sha256`, "eq", seal);
      if (list?.question_text_sha256)
        q = q.filter(
          `${at}->numeric_answer_set->>question_text_sha256`,
          "eq",
          list.question_text_sha256
        );
      return count(await q.select("id"));
    },
  };
}

/** Of these questions, the ones the app gives to students now: the practice reader for a practice
 *  question, the exam reader (with a seal that holds) for one kept for the exams. */
export async function servedNow(live: ReadonlyMap<string, Live>): Promise<Set<string>> {
  const { fetchCatalogQuestionPool } =
    await import("../../src/lib/supabase/queries/catalog-question-pool");
  const { readCatalogQuestionScope } =
    await import("../../src/lib/question-bank/catalog-question-scope");
  const { loadExamQuestions } = await import("../../src/lib/exams/questions");
  const served = new Set<string>();
  const skills = new Map<string, string[]>();
  const exams: string[] = [];
  for (const [id, { row, keys }] of live) {
    if (row.is_live !== true || keys.length !== 1) continue;
    if (row.pool !== "practice") {
      exams.push(id);
      continue;
    }
    try {
      const skill = readCatalogQuestionScope(keys[0].raw_model_response).skill.id;
      skills.set(skill, [...(skills.get(skill) ?? []), id]);
    } catch {
      // no reviewed skill: no reader ever takes it
    }
  }
  for (const [skillId, onlyIds] of skills)
    for (let i = 0; i < onlyIds.length; i += 60)
      await patiently(async () => {
        const some = onlyIds.slice(i, i + 60);
        const pool = await fetchCatalogQuestionPool({ skillId }, "practice", { onlyIds: some });
        for (const q of pool) served.add(q.id);
      });
  for (let i = 0; i < exams.length; i += 60)
    await patiently(async () => {
      for (const [id, q] of await loadExamQuestions(exams.slice(i, i + 60)))
        if (!/^0+$/.test(q.snapshot.binding.payloadSha256)) served.add(id);
    });
  return served;
}

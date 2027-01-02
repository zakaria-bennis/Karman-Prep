import "server-only";
/*
 * The remixes students asked for (src/lib/remix): each new question beside the one it came from, what the
 * two readers said before it was handed out, and how students did. Reading only; pulling one or putting
 * it back is in src/app/admin/bank/remixes/actions.ts, and nothing here writes to the bank.
 */
import type { Who } from "@/lib/ai/parts";
import { readSwitches } from "@/lib/ai/switches";
import type { BlindSolve, SideBySide } from "@/lib/remix/draft";
import type { Remix } from "@/lib/remix/check";
import { readAllCounted, readAllOf, readByIds } from "@/lib/db/read-all";
import { remixReview } from "@/lib/remix/review";
import { skill72 } from "@/lib/skills/ids72";
import type { StudentQuizQuestion } from "@/types/quiz";
import { loadAsStudent, type Shown } from "./as-student";
import { adb, DAY, fullName, namesApart } from "./db";

export type RemixStatus = "making" | "ready" | "failed" | "pulled";
export interface AdminRemix {
  id: string;
  status: RemixStatus;
  skill: string;
  math: boolean;
  /** The first words of the question. */
  stem: string;
  at: string;
  askedBy: string;
  tries: number;
  answered: number;
  right: number;
  /** What students said is wrong with it. */
  problems: Array<{ who: string; said: string }>;
  /** Among the newest ones; the others are listed because they were reported or taken out. */
  latest: boolean;
}
export interface RemixPair {
  id: string;
  sourceId: string;
  remix: Shown | null;
  source: Shown | null;
  record: { tries: number; solved: BlindSolve; judged: SideBySide } | null;
  /** A step simpler (-1), the same (0) or a step harder (1) than the question it came from. */
  level: number;
  key: string | null;
}
export interface RemixList {
  list: AdminRemix[];
  /** How many there are in all. */
  all: number;
  /** Of the last thirty days. */
  counts: { ready: number; pulled: number; failed: number; answered: number; right: number };
  /** Who has it (/admin/ai); null when that could not be read. */
  who: Who | null;
}

type Row = {
  id: string;
  source_question_id: string;
  skill72: string;
  asked_by: string;
  status: RemixStatus;
  question: StudentQuizQuestion | null;
  created_at: string;
  seq: number;
};
type TryRow = {
  remix_id: string;
  student_id: string;
  is_correct: boolean | null;
  answer: string | null;
  problem: string | null;
};

const LATEST = 60;
/** A skill the map no longer has, from its code: "rw-boundaries" reads "Boundaries". */
const named = (code: string) => {
  const w = code.replace(/^(m|rw)-/, "").replace(/-/g, " ");
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const plain = (t: string) =>
  t
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The latest ones, and every one reported or taken out, newest first; null when they could not be read. */
export async function loadRemixes(now = Date.now()): Promise<RemixList | null> {
  const db = adb();
  const COLUMNS = "id, source_question_id, skill72, asked_by, status, question, created_at, seq";
  const [newest, settled] = await Promise.all([
    db
      .from("question_remixes")
      .select(COLUMNS, { count: "exact" })
      .order("seq", { ascending: false })
      .limit(LATEST),
    Promise.all([
      readAllCounted<Row>((from, to, count) =>
        db
          .from("question_remixes")
          .select(COLUMNS, count)
          .eq("status", "pulled")
          .order("id")
          .range(from, to)
      ),
      readAllCounted<{ remix_id: string }>((from, to, count) =>
        db
          .from("question_remix_tries")
          .select("remix_id", count)
          .not("problem", "is", null)
          .order("remix_id")
          .order("student_id")
          .range(from, to)
      ),
    ]).catch(() => null),
  ]);
  if (newest.error || !settled) return null;
  const [out, told] = settled;
  const known = new Map([...((newest.data ?? []) as Row[]), ...out].map((r) => [r.id, r] as const));
  const older = await readByIds(
    [...new Set(told.map((t) => t.remix_id))].filter((x) => !known.has(x)),
    async (some) => {
      const { data, error } = await db.from("question_remixes").select(COLUMNS).in("id", some);
      if (error) throw error;
      return (data ?? []) as Row[];
    }
  ).catch(() => null);
  if (!older) return null;
  const rows = [...known.values(), ...older].sort((a, b) => b.seq - a.seq);
  const latest = new Set(((newest.data ?? []) as Row[]).map((r) => r.id));
  const since = new Date(now - 30 * DAY).toISOString();
  const month = (status: RemixStatus) =>
    db
      .from("question_remixes")
      .select("id", { count: "exact", head: true })
      .eq("status", status)
      .gte("created_at", since);
  const answers = () =>
    db
      .from("question_remix_tries")
      .select("remix_id", { count: "exact", head: true })
      .not("answer", "is", null)
      .gte("given_at", since);
  const [switches, tries, ready, pulled, failed, answered, right] = await Promise.all([
    readSwitches(),
    readAllOf<TryRow>(
      rows.map((r) => r.id),
      (some, from, to, count) =>
        db
          .from("question_remix_tries")
          .select("remix_id, student_id, is_correct, answer, problem", count)
          .in("remix_id", some)
          .order("remix_id")
          .order("student_id")
          .range(from, to)
    ).catch(() => null),
    month("ready"),
    month("pulled"),
    month("failed"),
    answers(),
    answers().eq("is_correct", true),
  ]);
  if (!tries || ready.error || pulled.error || failed.error || answered.error || right.error)
    return null;
  const triesOf = Map.groupBy(tries, (t) => t.remix_id);
  const who = new Map<string, string>();
  const ids = [
    ...new Set([
      ...rows.map((r) => r.asked_by),
      ...tries.filter((t) => t.problem).map((t) => t.student_id),
    ]),
  ];
  const people = await readByIds(ids, async (some) => {
    const { data } = await db
      .from("users")
      .select("id, clerk_id, first_name, last_name, email")
      .in("clerk_id", some);
    return (data ?? []) as Array<{ id: string; clerk_id: string } & Parameters<typeof fullName>[0]>;
  });
  const names = namesApart(people);
  for (const u of people) who.set(u.clerk_id, names.get(u.id) ?? fullName(u));
  return {
    all: newest.count ?? rows.length,
    who: switches?.remix ?? null,
    counts: {
      ready: ready.count ?? 0,
      pulled: pulled.count ?? 0,
      failed: failed.count ?? 0,
      answered: answered.count ?? 0,
      right: right.count ?? 0,
    },
    list: rows.map((r) => {
      const mine = triesOf.get(r.id) ?? [];
      const skill = skill72(r.skill72);
      return {
        id: r.id,
        latest: latest.has(r.id),
        status: r.status,
        skill: skill?.name ?? named(r.skill72),
        math: skill ? skill.section === "Math" : r.skill72.startsWith("m-"),
        stem: plain(r.question?.question_text ?? "").slice(0, 160),
        at: r.created_at,
        askedBy: who.get(r.asked_by) ?? "A student",
        tries: mine.length,
        answered: mine.filter((t) => t.answer !== null).length,
        right: mine.filter((t) => t.is_correct).length,
        problems: mine.flatMap((t) =>
          t.problem ? [{ who: who.get(t.student_id) ?? "A student", said: t.problem }] : []
        ),
      };
    }),
  };
}

/** One remix and the question it came from, both as a student sees them once answered. */
export async function loadRemixPair(id: string): Promise<RemixPair | null> {
  const { data, error } = await adb()
    .from("question_remixes")
    .select("id, source_question_id, question, answer, explanation, record, level")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as {
    id: string;
    source_question_id: string;
    question: StudentQuizQuestion | null;
    answer: { answer: string; alsoRight: string[] } | null;
    explanation: Remix["explanation"] | null;
    record: RemixPair["record"];
    level: number;
  };
  return {
    id: row.id,
    sourceId: row.source_question_id,
    key: row.answer?.answer ?? null,
    record: row.record,
    level: row.level,
    remix:
      row.question && row.answer && row.explanation
        ? {
            question: { ...row.question, id: row.id },
            review: remixReview(
              { question: row.question, answer: row.answer.answer, explanation: row.explanation },
              row.answer.answer,
              true
            ),
          }
        : null,
    source: await loadAsStudent(row.source_question_id),
  };
}

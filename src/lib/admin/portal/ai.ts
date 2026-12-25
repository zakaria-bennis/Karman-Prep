import "server-only";
/*
 * What /admin/ai shows: each part's switch and what it has cost (ai_spend), and the tutor's answers a student
 * said look wrong. What could not be read is null, never a zero.
 */
import { hasKey, AI_PARTS, type AiPart, type Switches } from "@/lib/ai/parts";
import { dailyCap } from "@/lib/ai/spend";
import type { SpendJob } from "@/lib/ai/ledger";
import { readSwitches } from "@/lib/ai/switches";
import { addDayKey } from "@/lib/dates/calendar-days";
import { skill72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { adb, count, rows } from "./db";
import { must } from "./needs-read";
import type { Need } from "./needs-types";

/** How far back the page looks, today included. */
export const AI_DAYS = 30;

/** Money in millionths of a dollar. */
export type Spent = { calls: number; failed: number; micros: number };
export type SpendRow = Spent & { day: string; job: string };
export type AiCost = {
  /** Oldest first, one for each day whether or not anything was spent. */
  days: { day: string; micros: number }[];
  today: number;
  all: Spent;
  byJob: Partial<Record<SpendJob, Spent>>;
};

const NONE: Spent = { calls: 0, failed: 0, micros: 0 };
const add = (a: Spent, b: Spent): Spent => ({
  calls: a.calls + b.calls,
  failed: a.failed + b.failed,
  micros: a.micros + b.micros,
});

export function costOfDays(spent: readonly SpendRow[], today: string): AiCost {
  const byDay = new Map<string, number>();
  const byJob: Record<string, Spent> = {};
  let all = NONE;
  for (const r of spent) {
    // a bigint can arrive as text
    const one = { calls: Number(r.calls), failed: Number(r.failed), micros: Number(r.micros) };
    byDay.set(r.day, (byDay.get(r.day) ?? 0) + one.micros);
    byJob[r.job] = add(byJob[r.job] ?? NONE, one);
    all = add(all, one);
  }
  const days = Array.from({ length: AI_DAYS }, (_, i) => addDayKey(today, i + 1 - AI_DAYS));
  return {
    days: days.map((day) => ({ day, micros: byDay.get(day) ?? 0 })),
    today: byDay.get(today) ?? 0,
    all,
    byJob,
  };
}

export type DoubtedAnswer = Extract<Need, { kind: "answer" }>;
export type AiPage = {
  switches: Switches | null;
  /** The parts whose key is on the server. */
  ready: AiPart[];
  cost: AiCost | null;
  cap: number;
  /** Spoken questions; what they cost is on Cloudflare's own bill. */
  spoken: number | null;
  answers: DoubtedAnswer[] | null;
};

export async function loadAi(now = Date.now()): Promise<AiPage> {
  const db = adb();
  const today = dayKey(now);
  const since = addDayKey(today, 1 - AI_DAYS);
  const [switches, spent, spoken, answers] = await Promise.all([
    readSwitches(),
    db
      .from("ai_spend")
      .select("day, job, calls, failed, micros")
      .gte("day", since)
      .order("day", { ascending: false })
      .limit(1000),
    count(db.from("voice_turns").select("id", { count: "exact", head: true }).gte("day", since)),
    doubtedAnswers().catch((e: Error) => {
      console.error("[admin/ai] doubted answers could not be read:", e.message);
      return null;
    }),
  ]);
  return {
    switches,
    ready: AI_PARTS.filter((p) => hasKey(process.env, p)),
    cost: spent.error ? null : costOfDays((spent.data ?? []) as SpendRow[], today),
    cap: dailyCap(process.env),
    spoken,
    answers,
  };
}

/** The tutor's answers a student said look wrong, for Today and for /admin/ai. The title is the skill, never
 *  the student's words: it goes into the founder's log when the row is settled. */
export async function doubtedAnswers(): Promise<DoubtedAnswer[]> {
  const db = adb();
  type Row = {
    id: string;
    question_id: string;
    remix_id: string | null;
    skill_id: string | null;
    asked: string;
    reply: string;
    created_at: string;
  };
  const waiting = await must<Row>(
    db
      .from("ai_answer_reports")
      .select("id, question_id, remix_id, skill_id, asked, reply, created_at")
      .eq("state", "waiting")
      .order("created_at", { ascending: false })
      .limit(100)
  );
  const remixes = waiting.flatMap((r) => (r.remix_id ? [r.remix_id] : []));
  const stems = new Map(
    (remixes.length
      ? await rows<{ id: string; question: { question_text?: string } | null }>(
          db.from("question_remixes").select("id, question").in("id", remixes)
        )
      : []
    ).map((r) => [r.id, r.question?.question_text ?? null])
  );
  return waiting.map((r) => ({
    kind: "answer",
    id: `answer:${r.id}`,
    title: (r.skill_id && skill72(r.skill_id)?.name) || "One question",
    detail: "A student says Karman\u2019s answer is wrong",
    at: r.created_at,
    reportId: r.id,
    asked: r.asked,
    reply: r.reply,
    questionId: r.question_id,
    remix: r.remix_id ? { id: r.remix_id, stem: stems.get(r.remix_id) ?? null } : null,
  }));
}

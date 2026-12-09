// Server only. Reads one student's recorded answers and hands them to the signal rules
// (signals.ts). It reads what is already kept (quiz_runs, quiz_run_responses,
// quiz_response_signals, exam_sittings, exam_responses) and writes nothing. The caller has checked
// that the tutor may see this student; classmates are compared only when `classmates` is true
// (the tutor leads the student's class, so may see both of them).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72 } from "@/lib/skills/ids72";
import { allPages, chunks } from "@/lib/tutor-portal/paged";
import {
  readSignals,
  readingFloorMs,
  RULES,
  type Answer,
  type ClassmateMiss,
  type Device,
  type Signal,
} from "./signals";

const db = () => createAdminClient() as unknown as SupabaseClient;
const DAY = 86_400_000;
/** Twice the 30 days shown, so each set can be compared with what came before it. */
const READ_DAYS = RULES.showDays * 2;

const RUN_NAMES: Record<string, string> = {
  "daily-ten": "Daily 10",
  "practice-set": "Practice set",
  "domain-quiz": "Domain quiz",
  "full-test": "Full test",
  diagnostic: "Diagnostic",
  "time-trial": "Time trial",
};
const MODULES: Record<string, string> = {
  rw1: "Reading and Writing, module 1",
  rw2: "Reading and Writing, module 2",
  m1: "Math, module 1",
  m2: "Math, module 2",
};

type RunAnswer = {
  run_id: string;
  ordinal: number;
  question_id: string;
  skill_id: string;
  difficulty: number;
  student_answer: string;
  is_correct: boolean;
  response_time_seconds: number;
  answered_at: string;
  quiz_runs: { kind: string; started_at: string };
};
type Kept = {
  run_id: string;
  question_id: string;
  active_ms: number;
  away_ms: number;
  answered_ms: number | null;
  pastes: number;
  copies: number;
  screenshot_keys: number;
  tool_keys: number;
  device: Partial<Device> | null;
};
type ExamAnswer = {
  sitting_id: string;
  module: string;
  position: number;
  question_id: string;
  answer: string | null;
  is_correct: boolean | null;
  seconds: number;
  updated_at: string;
  exam_sittings: { form: number; started_at: string };
};

export const wordsIn = (...parts: (string | null | undefined)[]) =>
  parts.reduce((n, p) => n + (p?.trim() ? p.trim().split(/\s+/).length : 0), 0);

function deviceOf(d: Partial<Device> | null): Device | null {
  if (!d || typeof d.touch !== "boolean" || typeof d.utcOffset !== "number") return null;
  return { touch: d.touch, utcOffset: d.utcOffset, width: d.width ?? 0, height: d.height ?? 0 };
}

async function readMany<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !Array.isArray(data) ? [] : (data as T[]);
  } catch {
    return [];
  }
}

export async function loadSignals(
  clerkId: string,
  opts: { classmates: boolean; nowMs?: number }
): Promise<Signal[]> {
  const d = db();
  const nowMs = opts.nowMs ?? Date.now();
  const since = new Date(nowMs - READ_DAYS * DAY).toISOString();

  const [runAnswers, kept, examAnswers] = await Promise.all([
    allPages<RunAnswer>((from, to) =>
      d
        .from("quiz_run_responses")
        .select(
          "run_id, ordinal, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at, quiz_runs!inner(kind, started_at)"
        )
        .eq("quiz_runs.student_id", clerkId)
        .gte("answered_at", since)
        .order("answered_at")
        .range(from, to)
    ),
    allPages<Kept>((from, to) =>
      d
        .from("quiz_response_signals")
        .select(
          "run_id, question_id, active_ms, away_ms, answered_ms, pastes, copies, screenshot_keys, tool_keys, device"
        )
        .eq("student_id", clerkId)
        .gte("updated_at", since)
        .order("updated_at")
        .range(from, to)
    ),
    allPages<ExamAnswer>((from, to) =>
      d
        .from("exam_responses")
        .select(
          "sitting_id, module, position, question_id, answer, is_correct, seconds, updated_at, exam_sittings!inner(form, started_at)"
        )
        .eq("exam_sittings.student_id", clerkId)
        .not("is_correct", "is", null)
        .gte("updated_at", since)
        .order("updated_at")
        .range(from, to)
    ),
  ]);
  if (runAnswers.length === 0 && examAnswers.length === 0) return [];

  const record = new Map(kept.map((k) => [`${k.run_id}:${k.question_id}`, k]));

  // an exam answer carries no level, and only the bank says which questions are typed
  const pastedIds = kept.filter((k) => k.pastes > 0).map((k) => k.question_id);
  const lightIds = [...new Set([...examAnswers.map((e) => e.question_id), ...pastedIds])];
  const light = new Map<string, { difficulty_level: number; answer_format: string }>();
  for (const part of chunks(lightIds, 150))
    for (const q of await readMany<{
      id: string;
      difficulty_level: number;
      answer_format: string;
    }>(d.from("quiz_questions").select("id, difficulty_level, answer_format").in("id", part)))
      light.set(q.id, q);

  const answers: Answer[] = [
    ...runAnswers.map((r): Answer => {
      const k = record.get(`${r.run_id}:${r.question_id}`) ?? null;
      return {
        setId: r.run_id,
        setName: RUN_NAMES[r.quiz_runs.kind] ?? "Practice",
        setAt: Date.parse(r.quiz_runs.started_at),
        number: r.ordinal + 1,
        part: null,
        questionId: r.question_id,
        skill: skill72(r.skill_id)?.name ?? null,
        level: r.difficulty,
        right: r.is_correct,
        answer: r.student_answer,
        typed: light.get(r.question_id)?.answer_format === "numeric_entry",
        at: Date.parse(r.answered_at),
        words: null,
        ms: k?.answered_ms ?? (r.response_time_seconds > 0 ? r.response_time_seconds * 1000 : null),
        record: k && {
          activeMs: k.active_ms,
          awayMs: k.away_ms,
          pastes: k.pastes,
          copies: k.copies,
          screenshotKeys: k.screenshot_keys,
          toolKeys: k.tool_keys,
          device: deviceOf(k.device),
        },
      };
    }),
    ...examAnswers.map(
      (e): Answer => ({
        setId: e.sitting_id,
        setName: `Exam ${e.exam_sittings.form}`,
        setAt: Date.parse(e.exam_sittings.started_at),
        number: e.position + 1,
        part: MODULES[e.module] ?? null,
        questionId: e.question_id,
        skill: null,
        level: light.get(e.question_id)?.difficulty_level ?? 0,
        right: e.is_correct === true,
        answer: e.answer ?? "",
        typed: false,
        at: Date.parse(e.updated_at),
        words: null,
        ms: e.seconds > 0 ? e.seconds * 1000 : null,
        record: null,
      })
    ),
  ];

  // the words are read only for answers that could be faster than reading: hard, right, and
  // quicker than the longest question could be read
  const shown = nowMs - RULES.showDays * DAY;
  const quick = answers.filter(
    (a) =>
      a.setAt >= shown && a.level >= RULES.hardLevel && a.ms !== null && a.ms < readingFloorMs(700)
  );
  const words = new Map<string, number>();
  for (const part of chunks([...new Set(quick.map((a) => a.questionId))], 100))
    for (const q of await readMany<{
      id: string;
      question_text: string;
      passage: string | null;
      passage_a: string | null;
      passage_b: string | null;
      passage_intro: string | null;
    }>(
      d
        .from("quiz_questions")
        .select("id, question_text, passage, passage_a, passage_b, passage_intro")
        .in("id", part)
    ))
      words.set(
        q.id,
        wordsIn(q.question_text, q.passage, q.passage_a, q.passage_b, q.passage_intro)
      );
  for (const a of quick) a.words = words.get(a.questionId) ?? null;

  const misses = opts.classmates ? await classmateMisses(d, clerkId, answers, shown) : [];
  return readSignals(answers, misses, nowMs);
}

/** Wrong answers by the student's classmates to the questions this student missed. */
async function classmateMisses(
  d: SupabaseClient,
  clerkId: string,
  answers: readonly Answer[],
  shown: number
): Promise<ClassmateMiss[]> {
  const missed = [
    ...new Set(answers.filter((a) => !a.right && a.setAt >= shown).map((a) => a.questionId)),
  ];
  if (missed.length < RULES.classmate.min) return [];
  const me = await d.from("users").select("id").eq("clerk_id", clerkId).maybeSingle();
  const userId = (me.data as { id: string } | null)?.id;
  if (!userId) return [];
  const mine = await readMany<{ cohort_id: string }>(
    d.from("cohort_members").select("cohort_id").eq("user_id", userId).is("left_at", null)
  );
  if (mine.length === 0) return [];
  const members = await readMany<{ user_id: string }>(
    d
      .from("cohort_members")
      .select("user_id")
      .in(
        "cohort_id",
        mine.map((m) => m.cohort_id)
      )
      .is("left_at", null)
      .neq("user_id", userId)
  );
  if (members.length === 0) return [];
  const people = await readMany<{
    clerk_id: string | null;
    first_name: string | null;
    last_name: string | null;
  }>(
    d
      .from("users")
      .select("clerk_id, first_name, last_name")
      .in("id", [...new Set(members.map((m) => m.user_id))].slice(0, 200))
  );
  const nameOf = new Map<string, string>();
  for (const p of people)
    if (p.clerk_id)
      nameOf.set(
        p.clerk_id,
        [p.first_name, p.last_name?.trim() ? `${p.last_name.trim()[0]}.` : null]
          .filter(Boolean)
          .join(" ") || "a classmate"
      );
  const mates = [...nameOf.keys()];
  if (mates.length === 0) return [];
  const since = new Date(shown - RULES.classmate.withinMs).toISOString();

  const out: ClassmateMiss[] = [];
  for (const part of chunks(missed, 100)) {
    const [runs, exams] = await Promise.all([
      readMany<{
        question_id: string;
        student_answer: string;
        answered_at: string;
        quiz_runs: { student_id: string };
      }>(
        d
          .from("quiz_run_responses")
          .select("question_id, student_answer, answered_at, quiz_runs!inner(student_id)")
          .in("question_id", part)
          .eq("is_correct", false)
          .in("quiz_runs.student_id", mates)
          .gte("answered_at", since)
          .limit(1000)
      ),
      readMany<{
        question_id: string;
        answer: string | null;
        updated_at: string;
        exam_sittings: { student_id: string };
      }>(
        d
          .from("exam_responses")
          .select("question_id, answer, updated_at, exam_sittings!inner(student_id)")
          .in("question_id", part)
          .eq("is_correct", false)
          .in("exam_sittings.student_id", mates)
          .gte("updated_at", since)
          .limit(1000)
      ),
    ]);
    for (const r of runs)
      out.push({
        id: r.quiz_runs.student_id,
        classmate: nameOf.get(r.quiz_runs.student_id) ?? "a classmate",
        questionId: r.question_id,
        answer: r.student_answer,
        at: Date.parse(r.answered_at),
      });
    for (const e of exams)
      if (e.answer)
        out.push({
          id: e.exam_sittings.student_id,
          classmate: nameOf.get(e.exam_sittings.student_id) ?? "a classmate",
          questionId: e.question_id,
          answer: e.answer,
          at: Date.parse(e.updated_at),
        });
  }
  return out;
}

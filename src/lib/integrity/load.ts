// Server only. Reads one student's recorded answers and hands them to the bar for telling a tutor
// (verdict.ts). It reads what is already kept (quiz_runs, quiz_run_responses,
// quiz_response_signals, exam_sittings, exam_responses, live session times, the extra time setting)
// and writes nothing; saved.ts keeps the result. The caller has checked that the tutor may see this
// student; classmates are compared only when `classmates` is true (the tutor leads the class).
import "server-only";
import { examName } from "@/lib/exams/placement";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72 } from "@/lib/skills/ids72";
import { chunks } from "@/lib/tutor-portal/paged";
import { FAMILY, RULES, readingFloorMs, type Answer, type Device, type Shown } from "./signals";
import { readReport, type Report } from "./verdict";
import { classmateMisses } from "./classmates";
import { firstMet } from "./met-before";
import { pages, rows } from "./reads";
import { opening } from "./opening";

export const db = () => createAdminClient() as unknown as SupabaseClient;
export const DAY = 86_400_000;
/** Twice the 30 days shown, so each set can be compared with what came before it. */
const READ_DAYS = RULES.showDays * 2;
// Released official tests: the bank records only "original" or "generated" (origin), not which
// originals come from a released official test, so none can be left out yet. When it does, mark
// those answers excused here, where met-before questions are.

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
  used_hint: boolean;
  response_time_seconds: number;
  answered_at: string;
  quiz_runs: { kind: string; started_at: string };
};
type Kept = {
  run_id: string;
  question_id: string;
  active_ms: number;
  away_ms: number;
  aways: number;
  answered_ms: number | null;
  first_pick: string | null;
  last_pick: string | null;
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

/** What the tutor's card needs: the report, or null when the bar is not met or this viewer
 *  already said "Not an issue" and nothing newer has come in. Another tutor's dismissal never
 *  hides it; an admin is told who dismissed it and when. */
export interface Dishonesty {
  name: string;
  lines: string[];
  findings: Report["findings"];
  latest: number;
  /** Admins only, newest first; empty for a tutor. */
  dismissed: { by: string; at: number }[];
}

/** Who is looking: their own dismissals hide the card for them alone. */
export interface Viewer {
  userId: string;
  admin: boolean;
}

export type Dismissal = {
  through: string;
  dismissed_by: string | null;
  dismissed_at: string;
  users: { first_name: string | null; last_name: string | null } | null;
};

/** One check's result. Whether the bar is met, and when, does not depend on classmates (they only
 *  support), so a result made without them is the same verdict. */
export interface Outcome {
  flagged: boolean;
  /** The newest evidence behind a flag, ms; 0 when not flagged. */
  latest: number;
  /** The kinds and questions behind a flag, never a classmate. */
  evidence: { kind: string; questions: string[] }[];
  /** For the card: only when `card` was asked for and the bar is met. */
  card: Omit<Dishonesty, "dismissed"> | null;
  dismissals: Dismissal[];
}

type Opts = { classmates: boolean; card: boolean; nowMs: number };

/** The whole check for one student, or null when there is no such student. Throws ReadFailed when
 *  any read fails or comes back cut (reads.ts); the caller keeps no alert and saves nothing. */
export async function check(
  d: SupabaseClient,
  clerkId: string,
  opts: Opts
): Promise<Outcome | null> {
  const nowMs = opts.nowMs;
  const since = new Date(nowMs - READ_DAYS * DAY).toISOString();

  const me = (
    await rows<{
      id: string;
      first_name: string | null;
      last_name: string | null;
    }>(
      d.from("users").select("id, first_name, last_name").eq("clerk_id", clerkId).limit(1),
      "student"
    )
  )[0];
  if (!me) return null;

  const [runAnswers, kept, examAnswers, settings, dismissal, bookings, cohorts] = await Promise.all(
    [
      pages<RunAnswer>(
        (from, to) =>
          d
            .from("quiz_run_responses")
            .select(
              "run_id, ordinal, question_id, skill_id, difficulty, student_answer, is_correct, used_hint, response_time_seconds, answered_at, quiz_runs!inner(kind, started_at)"
            )
            .eq("quiz_runs.student_id", clerkId)
            .gte("answered_at", since)
            .order("answered_at")
            .order("id")
            .range(from, to),
        "answers"
      ),
      pages<Kept>(
        (from, to) =>
          d
            .from("quiz_response_signals")
            .select(
              "run_id, question_id, active_ms, away_ms, aways, answered_ms, first_pick, last_pick, pastes, copies, screenshot_keys, tool_keys, device"
            )
            .eq("student_id", clerkId)
            .gte("updated_at", since)
            .order("updated_at")
            .order("run_id")
            .order("question_id")
            .range(from, to),
        "what the page kept"
      ),
      pages<ExamAnswer>(
        (from, to) =>
          d
            .from("exam_responses")
            .select(
              "sitting_id, module, position, question_id, answer, is_correct, seconds, updated_at, exam_sittings!inner(form, started_at)"
            )
            .eq("exam_sittings.student_id", clerkId)
            .not("is_correct", "is", null)
            .gte("updated_at", since)
            .order("updated_at")
            .order("sitting_id")
            .order("question_id")
            .range(from, to),
        "exam answers"
      ),
      rows<{ prefs: { extraTime?: unknown } | null }>(
        d.from("student_settings").select("prefs").eq("user_id", me.id).limit(1),
        "extra time"
      ),
      rows<Dismissal>(
        d
          .from("integrity_dismissals")
          .select("through, dismissed_by, dismissed_at, users(first_name, last_name)")
          .eq("student_id", clerkId)
          .order("dismissed_at", { ascending: false })
          .limit(50),
        "dismissals"
      ),
      rows<{ scheduled_start: string; scheduled_end: string }>(
        d
          .from("bookings")
          .select("scheduled_start, scheduled_end")
          .eq("student_id", me.id)
          .neq("status", "cancelled")
          .gte("scheduled_end", since),
        "lessons"
      ),
      rows<{ cohort_id: string }>(
        d.from("cohort_members").select("cohort_id").eq("user_id", me.id).is("left_at", null),
        "classes"
      ),
    ]
  );
  const none: Outcome = {
    flagged: false,
    latest: 0,
    evidence: [],
    card: null,
    dismissals: dismissal,
  };
  if (runAnswers.length === 0) return none;

  const classes = cohorts.length
    ? await rows<{ scheduled_start: string; scheduled_end: string }>(
        d
          .from("sessions")
          .select("scheduled_start, scheduled_end")
          .in(
            "cohort_id",
            cohorts.map((c) => c.cohort_id)
          )
          .neq("status", "cancelled")
          .gte("scheduled_end", since),
        "class sessions"
      )
    : [];
  const live = [...bookings, ...classes].map((s) => [
    Date.parse(s.scheduled_start),
    Date.parse(s.scheduled_end),
  ]);
  const inSession = (at: number) => live.some(([a, b]) => at >= a && at <= b);

  const record = new Map(kept.map((k) => [`${k.run_id}:${k.question_id}`, k]));

  // an exam answer carries no level or skill, and only the bank says which questions are typed
  const pastedIds = kept.filter((k) => k.pastes > 0).map((k) => k.question_id);
  const examIds = examAnswers.map((e) => e.question_id);
  const lightIds = [...new Set([...examIds, ...pastedIds])];
  const light = new Map<string, { difficulty_level: number; answer_format: string }>();
  const skillOf = new Map<string, string>();
  for (const part of chunks(lightIds, 150)) {
    const [qs, bound] = await Promise.all([
      rows<{ id: string; difficulty_level: number; answer_format: string }>(
        d.from("quiz_questions").select("id, difficulty_level, answer_format").in("id", part),
        "question levels"
      ),
      rows<{ question_id: string; skill_id: string }>(
        d.from("question_skills72").select("question_id, skill_id").in("question_id", part),
        "question skills"
      ),
    ]);
    for (const q of qs) light.set(q.id, q);
    for (const b of bound) skillOf.set(b.question_id, b.skill_id);
  }

  const answers: Answer[] = [
    ...runAnswers.map((r): Answer => {
      const k = record.get(`${r.run_id}:${r.question_id}`) ?? null;
      const at = Date.parse(r.answered_at);
      const session = inSession(at);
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
        at,
        words: null,
        // only the browser's own stopwatch: a server's time can be cut short by a resend
        ms: k?.answered_ms ?? null,
        where: session ? "session" : "alone",
        excused: r.used_hint || r.quiz_runs.kind === "time-trial",
        record: k && {
          activeMs: k.active_ms,
          awayMs: k.away_ms,
          aways: k.aways,
          firstWrong: k.first_pick === null ? null : !r.is_correct || k.first_pick !== k.last_pick,
          copies: k.copies,
          screenshotKeys: k.screenshot_keys,
          toolKeys: k.tool_keys,
          pastes: k.pastes,
          device: deviceOf(k.device),
        },
      };
    }),
    ...examAnswers.map(
      (e): Answer => ({
        setId: e.sitting_id,
        setName: examName(e.exam_sittings.form, true),
        setAt: Date.parse(e.exam_sittings.started_at),
        number: e.position + 1,
        part: MODULES[e.module] ?? null,
        questionId: e.question_id,
        skill: skill72(skillOf.get(e.question_id) ?? "")?.name ?? null,
        level: light.get(e.question_id)?.difficulty_level ?? 0,
        right: e.is_correct === true,
        answer: e.answer ?? "",
        typed: false,
        at: Date.parse(e.updated_at),
        words: null,
        ms: e.seconds > 0 ? e.seconds * 1000 : null,
        where: "exam",
        excused: false,
        record: null,
      })
    ),
  ];

  // met before: a question the student answered earlier, before the 60 days read or anywhere else
  // answers are kept, is no longer a first meeting, so knowing it is never evidence (met-before.ts)
  const met = await firstMet(d, clerkId, [...new Set(answers.map((a) => a.questionId))], since);
  for (const a of answers) if ((met.get(a.questionId) ?? Infinity) < a.at) a.excused = true;

  // words are read only for answers that could be faster than reading: hard, timed by the
  // browser, and quicker than the longest question could be read
  const shownSince = nowMs - RULES.showDays * DAY;
  const quick = answers.filter(
    (a) =>
      a.setAt >= shownSince &&
      a.level >= RULES.hardLevel &&
      a.record !== null &&
      a.ms !== null &&
      a.ms < readingFloorMs(700)
  );
  const texts = await questionTexts(d, [...new Set(quick.map((a) => a.questionId))]);
  for (const a of quick) a.words = texts.get(a.questionId)?.words ?? null;

  const misses = opts.classmates ? await classmateMisses(d, me.id, answers, shownSince) : [];
  const extra = settings[0]?.prefs?.extraTime;
  const report = readReport(answers, misses, nowMs, {
    extraTime: typeof extra === "number" && extra > 1,
  });
  if (!report.flagged) return none;
  const main = report.findings.filter((f) => FAMILY[f.kind] !== null);
  const flagged: Outcome = {
    flagged: true,
    latest: report.latest,
    evidence: main.map((f) => ({
      kind: f.kind,
      questions: [...new Set(f.shown.map((x) => x.questionId))].slice(0, 40),
    })),
    card: null,
    dismissals: dismissal,
  };
  if (!opts.card) return flagged;

  // the questions themselves, opening words only, for "See the questions"
  const findings = report.findings.map((f) => ({ ...f, shown: f.shown.slice(0, 40) }));
  const wanted = [...new Set(findings.flatMap((f) => f.shown.map((s) => s.questionId)))];
  const openings = await questionTexts(
    d,
    wanted.filter((id) => !texts.has(id))
  );
  for (const [id, t] of texts) openings.set(id, t);
  const open = (s: Shown): Shown => ({ ...s, opening: openings.get(s.questionId)?.opening });
  return {
    ...flagged,
    card: {
      name: [me.first_name, me.last_name].filter(Boolean).join(" ") || "This student",
      lines: report.lines,
      findings: findings.map((f) => ({ ...f, shown: f.shown.map(open) })),
      latest: report.latest,
    },
  };
}

/** The card as this viewer sees it: hidden by their own "Not an issue" until newer evidence; an
 *  admin is told who dismissed it and when. */
export function forViewer(out: Outcome, viewer: Viewer): Dishonesty | null {
  if (!out.flagged || !out.card) return null;
  if (out.latest <= dismissedThrough(out.dismissals, viewer.userId)) return null;
  const dismissed = viewer.admin
    ? out.dismissals.slice(0, 3).map((x) => ({
        by:
          [
            x.users?.first_name,
            x.users?.last_name?.trim() ? `${x.users.last_name.trim()[0]}.` : null,
          ]
            .filter(Boolean)
            .join(" ") || "A tutor",
        at: Date.parse(x.dismissed_at),
      }))
    : [];
  return { ...out.card, dismissed };
}

/** The newest evidence this person has said "Not an issue" to, ms. */
export function dismissedThrough(
  list: readonly { through: string; dismissed_by: string | null }[],
  userId: string
): number {
  return Math.max(
    0,
    ...list.filter((x) => x.dismissed_by === userId).map((x) => Date.parse(x.through))
  );
}

/** Word counts and the first words of each question. */
async function questionTexts(
  d: SupabaseClient,
  ids: string[]
): Promise<Map<string, { words: number; opening: string }>> {
  const out = new Map<string, { words: number; opening: string }>();
  for (const part of chunks(ids, 100))
    for (const q of await rows<{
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
        .in("id", part),
      "question words"
    )) {
      out.set(q.id, {
        words: wordsIn(q.question_text, q.passage, q.passage_a, q.passage_b, q.passage_intro),
        opening: opening(q.passage ?? q.passage_a ?? q.question_text ?? ""),
      });
    }
  return out;
}

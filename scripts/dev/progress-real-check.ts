/*
 * READ-ONLY. What Progress shows a student after a full-length exam, the old way and the new way, from
 * their real rows. Selects only; prints numbers, never an id, email or question.
 *
 *   npx tsx scripts/dev/progress-real-check.ts --env ../../../.env.local --form 99 --since 2026-12-09
 *
 * Picks the newest finished sitting of that form since that day, and reads that student's exam
 * answers, challenge answers, Daily 10 runs and practice. Practice and Daily 10 answers are counted
 * as they are on the page only roughly (their time is capped the same way); the student checked on
 * 2026-12-09 had none.
 */
import { SKILLS72 } from "@/lib/skills/ids72";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { activity, streakOf } from "@/app/dashboard/student/_portal/progressData";
import { ledger, clock, minSec } from "@/app/dashboard/student/_portal/progressStats";
import { buildStudent, type ProgressInput } from "@/lib/portal/progress";
import {
  challengeCounted,
  challengeDaysCentral,
  examAnswersCounted,
  type ChallengeRow,
  type ExamResponseRow,
} from "@/lib/portal/progress-counted";
import { scoredResult } from "@/lib/exams/scored-result";
import type { ExamResult } from "@/lib/exams/result";

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const env = Object.fromEntries(
  fs
    .readFileSync(arg("env", ".env.local"), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [
        l.slice(0, i).trim(),
        l
          .slice(i + 1)
          .trim()
          .replace(/^"|"$/g, ""),
      ];
    })
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
};

async function main() {
  const [sitting] = must(
    await db
      .from("exam_sittings")
      .select("id, student_id, completed_at, form, result")
      .eq("form", Number(arg("form", "99")))
      .gte("started_at", `${arg("since", "2026-12-09")}T00:00:00Z`)
      .not("completed_at", "is", null)
      .order("started_at", { ascending: false })
      .limit(1)
  ) as { id: string; student_id: string; completed_at: string; form: number; result: ExamResult }[];
  if (!sitting) throw new Error("no finished sitting found");
  const sid = sitting.student_id;
  const sittings = must(
    await db
      .from("exam_sittings")
      .select("id, completed_at, form, result")
      .eq("student_id", sid)
      .not("completed_at", "is", null)
  ) as { id: string; completed_at: string; form: number; result: ExamResult | null }[];
  const responses = must(
    await db
      .from("exam_responses")
      .select("sitting_id, answer, is_correct, seconds")
      .in(
        "sitting_id",
        sittings.map((s) => s.id)
      )
  ) as ExamResponseRow[];
  const challenges = must(
    await db
      .from("daily_challenge_answers")
      .select("day, is_correct, answered_at, active_ms")
      .eq("student_id", sid)
  ) as ChallengeRow[];
  const practice = must(
    await db
      .from("quiz_run_responses")
      .select("is_correct, answered_at, response_time_seconds, quiz_runs!inner(student_id, kind)")
      .eq("quiz_runs.student_id", sid)
      .in("quiz_runs.kind", ["daily-ten", "practice-set", "domain-quiz"])
  ) as { is_correct: boolean; answered_at: string; response_time_seconds: number | null }[];

  const nowMs = Date.now();
  const base: ProgressInput = {
    nowMs,
    answers: practice.map((p) => ({
      at: p.answered_at,
      correct: p.is_correct,
      seconds: p.response_time_seconds ?? 0,
    })),
    exams: [],
    kept: [],
    dailyDays: [],
    challengeDays: [],
    sets: [],
    bursts: [],
    testDate: null,
    proficientAt: () => 0,
    proficientNow: 0,
  };
  const examsOf = (own: Set<string>) =>
    sittings.flatMap((x) => {
      const r = scoredResult(x.result, { form: x.form, at: x.completed_at, where: "portal" });
      if (!r) return [];
      const counted = own.has(x.id);
      return [
        {
          at: x.completed_at,
          total: r.total,
          rw: r.reading.score,
          math: r.math.score,
          ...(counted ? {} : { right: r.reading.right + r.math.right }),
          ...(counted ? {} : { asked: r.reading.scored + r.math.scored }),
          form: x.form,
        },
      ];
    });

  const before = buildStudent({
    ...base,
    exams: examsOf(new Set()),
    challengeDays: [...new Set(challenges.map((c) => c.day))],
  });
  const exam = examAnswersCounted(responses, sittings);
  const after = buildStudent({
    ...base,
    counted: [...exam.counted, ...challengeCounted(challenges)],
    exams: examsOf(exam.answered),
    challengeDays: challengeDaysCentral(challenges),
  });

  // the exam's Central day, as the day card shows it
  const show = (s: ReturnType<typeof buildStudent>) => {
    const log = activity(s);
    const book = ledger(s, log);
    const last = (k: keyof typeof book) => book[k][book[k].length - 1];
    const examDay = s.exams.length ? s.exams[s.exams.length - 1].day : s.days;
    const card = log[examDay];
    return [
      clock(last("time")),
      String(last("questions")),
      `${last("skills")} of ${SKILLS72.length}`,
      `${minSec(last("pace"))} per question`,
      String(last("days")),
      String(last("exams")),
      `${card.questions} questions`,
      `${clock(card.minutes)} invested`,
      `${streakOf(s, log).current} day streak`,
      card.challenge ? "yes" : "no",
    ];
  };
  const names = [
    "Time invested",
    "Questions answered",
    "Platinum skills",
    "Pacing",
    "Days practiced",
    "Exams taken",
    "Exam day: questions",
    "Exam day: time",
    "Streak",
    "Exam day: challenge marked",
  ];
  const old = show(before);
  const now = show(after);
  console.log(`| Number | Old reading | New reading |\n|---|---|---|`);
  names.forEach((n, i) => console.log(`| ${n} | ${old[i]} | ${now[i]} |`));
  const answered = responses.filter((r) => r.sitting_id === sitting.id && r.answer?.trim()).length;
  const served = responses.filter((r) => r.sitting_id === sitting.id).length;
  console.log(
    `\nExam rows: ${served} served, ${answered} answered; challenge answers: ${challenges.length}; practice and Daily 10 answers: ${practice.length}.`
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

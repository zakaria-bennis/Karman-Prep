/*
 * Server only. Time trials on the quiz-run machinery: one timed section ("time-trial" run, scope
 * = section) at the student's current pace, graded when it is submitted or its time runs out
 * (submitSection in runs.ts), then scored by the pure round rule in src/lib/student/time-trial.ts.
 * The round's result lives in quiz_runs.result.trial, so the next round's pace is read from the
 * latest finished run. Each round is also written to time_trial_runs for Progress and Homework.
 * The accuracy baseline is read from the student's untimed answers and the diagnostic and
 * full-length tests, and frozen into the run when the round starts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { loadSkillAnswers } from "@/lib/student/skill-levels-server";
import {
  BASELINE_WINDOW_DAYS,
  DEFAULT_BASELINE,
  TRIAL_FLOOR,
  TRIAL_GRACE_MS,
  baselineAccuracy,
  nextStanding,
  scoreRound,
  trialSeconds,
  trialSectionTitle,
  type BaselineAnswer,
  type TrialRoundResult,
  type TrialSection,
  type TrialStart,
} from "@/lib/student/time-trial";
import { SKILLS72 } from "@/lib/skills/ids72";
import { pool72, skills72Of } from "@/lib/play/server/pool72";
import type { Allowed } from "@/lib/play/server/student-id";
import { changeRunResult } from "@/lib/play/server/run-result";
import { assembleTrialModule } from "./forms";
import { QUESTION_ORIGIN, sourceOfAnswer, type WithQuestionOrigin } from "./variant-source";
import { loadQuizAccess, type QuizAccess } from "./plan-gate";
import { assertEnoughForTrial, HARDEST_MESSAGE, PlanLimitError } from "./plan-limit";
import {
  abandonOpenRun,
  answeredInRuns,
  findOpenRun,
  getOwnedRun,
  latestFinishedRun,
  loadResponses,
} from "./run-store";
import { insertOneStart } from "./one-start";
import type { RunRecord, RunResponse, RunView } from "./run-types";
import { beyondPlan } from "./begun-run";
import { answersKept, loadPicks, openView } from "./run-picks";
import { buildView, sectionQuestionIds } from "./run-view";

const trialSectionSchema = z.enum(["reading", "math"]);

/** Below this many questions a round would not mean much; the bank is too thin. */
const MIN_TRIAL_QUESTIONS = 5;

const roundOf = (run: RunRecord | null): TrialRoundResult | null => run?.result?.trial ?? null;

/** Run kinds that count toward the baseline: untimed practice, the diagnostic and full tests. */
const BASELINE_RUN_KINDS = ["daily-ten", "practice-set", "domain-quiz", "full-test", "diagnostic"];
const sectionOfSkill = new Map(
  CATALOG_SKILLS.map((s) => [s.id, (s.subject === "math" ? "math" : "reading") as TrialSection])
);

/** Questions sampled from each of a section's skills for a round. */
const TRIAL_SAMPLE_PER_SKILL = 8;

/** The student's recent answers outside time trials, by section, for the accuracy baseline; `bySkill`
 *  files the newest of them under the skills too. */
export async function loadBaselineAnswers(
  clerkId: string,
  bySkill = false
): Promise<BaselineAnswer[]> {
  const since = new Date(Date.now() - BASELINE_WINDOW_DAYS * 86_400_000).toISOString();
  const db = createAdminClient() as unknown as SupabaseClient;
  const [runs, catalog] = await Promise.all([
    db
      .from("quiz_run_responses")
      .select(
        `question_id, skill_id, is_correct, answered_at, quiz_runs!inner(kind), ${QUESTION_ORIGIN}`
      )
      .eq("student_id", clerkId)
      .in("quiz_runs.kind", BASELINE_RUN_KINDS)
      .gte("answered_at", since)
      .order("answered_at", { ascending: false })
      .limit(1000),
    loadSkillAnswers(clerkId).catch(() => []),
  ]);
  const out: BaselineAnswer[] = [];
  const rows = (runs.data ?? []) as unknown as ({
    question_id: string;
    skill_id: string;
    is_correct: boolean;
    answered_at: string;
  } & WithQuestionOrigin)[];
  const filed = bySkill ? await filedSkills(rows.slice(0, 2 * SKILL_LOOKUP)) : new Map();
  for (const r of rows) {
    const section = sectionOfSkill.get(r.skill_id);
    if (section) {
      const skill72 = filed.get(r.question_id)?.id;
      out.push({
        section,
        correct: r.is_correct,
        at: r.answered_at,
        ...(skill72 && { skill72 }),
      });
    }
  }
  for (const a of catalog) {
    const section = sectionOfSkill.get(a.skillId);
    if (section) out.push({ section, correct: a.correct, at: a.at });
  }
  return out;
}

/** Questions looked up at once. */
const SKILL_LOOKUP = 150;
/** The rows' skills. A failed lookup leaves the section's accuracy to judge by. */
async function filedSkills(
  rows: readonly ({ question_id: string; skill_id: string } & WithQuestionOrigin)[]
) {
  const asked = rows.map((r) => ({
    questionId: r.question_id,
    catalogSkillId: r.skill_id,
    sourceId: sourceOfAnswer(r),
  }));
  const parts = await Promise.all(
    [asked.slice(0, SKILL_LOOKUP), asked.slice(SKILL_LOOKUP)]
      .filter((part) => part.length)
      .map((part) => skills72Of(part))
  ).catch(() => []);
  return new Map(parts.flatMap((part) => [...part]));
}

/** Whether an open round's time is up (its limit and the grace), by the server's clock. A time
 *  trial's clock is the server's: the round started when the server made it. */
export function trialTimeIsUp(run: Pick<RunRecord, "startedAt" | "form">, now = Date.now()) {
  if (run.form.waiting) return false; // its clock has not started
  const seconds = run.form.sections[0]?.seconds;
  const started = Date.parse(run.startedAt);
  return !!seconds && Number.isFinite(started) && now - started > seconds * 1000 + TRIAL_GRACE_MS;
}

/** How long a round made ready and never started is kept. */
const WAITING_MS = 60 * 60_000;

/** Start was pressed on a round that was made ready behind its placard: its clock starts now. A round
 *  already under way keeps its own start. Returns when it started. `ago`: pressed this long ago (ms) on a dead line;
 *  never so long that its time would be up, since its answers are still to come. */
export async function beginTrial(
  clerkId: string,
  runId: string,
  ago = 0
): Promise<{ startedAt: string }> {
  const run = await getOwnedRun(runId, clerkId);
  if (!run || run.kind !== "time-trial" || run.completedAt)
    throw new Error("Practice session is unavailable");
  if (!run.form.waiting) return { startedAt: run.startedAt };
  if (beyondPlan(run, await loadQuizAccess(clerkId))) throw new PlanLimitError(HARDEST_MESSAGE);
  const { waiting: _, ...form } = run.form;
  const limit = (form.sections[0]?.seconds ?? 0) * 1000;
  const startedAt = new Date(Date.now() - Math.min(ago, limit)).toISOString();
  const { error } = await (createAdminClient() as unknown as SupabaseClient)
    .from("quiz_runs")
    .update({ form, started_at: startedAt })
    .eq("id", run.id)
    .eq("student_id", clerkId)
    .is("completed_at", null);
  if (error) throw new Error("Run could not be saved");
  return { startedAt };
}

/** An open round whose time is up with nothing answered (left open; a tab can come back days later)
 *  is set aside as abandoned when the student presses Start: never scored, never counted toward the
 *  next round's pace, and a new round starts. A round with answers, graded or kept as they were given
 *  (quiz_run_picks), is reopened instead: its time is up, so it submits itself at once with them.
 *  Returns the questions of a round it set aside, or null. */
export async function abandonStaleTrial(
  run: RunRecord,
  responses: readonly RunResponse[],
  now = Date.now(),
  /** The student's plan now: a round made ready on a wider one and never begun is made again. */
  access?: Pick<QuizAccess, "practiceSet">
): Promise<ReadonlySet<string> | null> {
  if (responses.length) return null;
  if (run.form.waiting) {
    if (access && beyondPlan(run, access)) {
      await abandonOpenRun(run);
      return new Set();
    }
    // made ready behind its placard and never started: good for an hour (the pace, the accuracy and the
    // questions are the student's of then), and nobody saw its questions
    if (now - Date.parse(run.startedAt) < WAITING_MS) return null;
    await abandonOpenRun(run);
    return new Set();
  }
  if (!trialTimeIsUp(run, now) || (await answersKept(run.id))) return null;
  await abandonOpenRun(run);
  return new Set(run.form.sections.flatMap((s) => s.questionIds));
}

/** Starts the section's next round, resumes the open one while its time lasts, or sets an
 *  expired one with no answer aside and starts the next. */
export async function startTimeTrial(
  clerkId: string,
  rawSection: string,
  /** Made ready behind its placard: the clock waits for Start (beginTrial). */
  wait = false,
  allowed?: Allowed
): Promise<RunView> {
  const section = trialSectionSchema.parse(rawSection);
  // what does not wait on the plan is read beside the open run (speed pass, 2026-12-03); the open
  // run still wins, and the plan's limit is met only after it
  const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);
  const openRead = early(findOpenRun(clerkId, "time-trial", section));
  const accessRead = early(loadQuizAccess(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const finishedRead = early(latestFinishedRun(clerkId, "time-trial", section));
  const answersRead = early(loadBaselineAnswers(clerkId));
  await allowed;
  const open = await openRead;
  // the questions of a round just set aside count as seen for the next one (founder's orchestrator,
  // 2026-12-09): they come after never-answered ones, but a small pool still fills the round
  let looked: ReadonlySet<string> = new Set();
  if (open) {
    const responses = await loadResponses(open.id);
    const setAside = await abandonStaleTrial(open, responses, Date.now(), await accessRead);
    if (!setAside) return openView(open, responses);
    looked = setAside;
  }
  const access = await accessRead;
  assertEnoughForTrial(access, MIN_TRIAL_QUESTIONS);
  const [finished, history, bank, answers] = await Promise.all([
    finishedRead,
    heard,
    // a sample of each skill, not the whole section (founder, 2026-11-23: "getting your questions
    // ready" took far too long); the module still draws a full, fresh 27 or 22 from it
    pool72(
      SKILLS72.filter(
        (s) => s.section === (section === "math" ? "Math" : "Reading and Writing")
      ).map((s) => s.id),
      access.maxDifficulty,
      access.practiceSet,
      TRIAL_SAMPLE_PER_SKILL,
      { answered: heard }
    ),
    answersRead,
  ]);
  const standing: TrialStart = {
    ...nextStanding(roundOf(finished)),
    baseline: baselineAccuracy(section, answers),
  };
  const picked = assembleTrialModule(bank.items, {
    section,
    maxDifficulty: access.maxDifficulty,
    seed: `${clerkId}:time-trial:${section}:${Date.now()}`,
    answered: new Set([...history.keys(), ...looked]),
  });
  const ids = picked.map((i) => i.id).slice(0, access.questionsLeft ?? picked.length);
  if (ids.length < MIN_TRIAL_QUESTIONS)
    throw new Error("No distinct approved questions are available");
  const title = `${trialSectionTitle(section)}, round ${standing.round}`;
  const { run, made } = await insertOneStart(
    {
      studentId: clerkId,
      kind: "time-trial",
      scope: section,
      form: {
        title: "Time trial",
        grading: "end",
        trial: standing,
        ...(wait ? { waiting: true as const } : {}),
        // the portal's coins and ending (src/lib/play)
        play: {
          mode: "trial",
          scope: { kind: "section", section: section === "math" ? "Math" : "Reading and Writing" },
          practiceSet: access.practiceSet,
        },
        sections: [
          {
            key: section === "reading" ? "rw1" : "m1",
            title,
            subject: section,
            // A shorter round (Free plan's last questions, a thin bank) keeps the per-question pace.
            seconds: trialSeconds(section, standing.multiplier, ids.length),
            questionIds: ids,
          },
        ],
      },
      snapshots: ids.map((id) => bank.snapshots.get(id)!),
      items: bank.items,
      sequence: [],
    },
    `time-trial:${section}`,
    { open, answered: history }
  );
  return made ? buildView(run, []) : openView(run, await loadResponses(run.id));
}

/** Pure: the round's result from the finished run's answers and the time it took. */
export function trialRoundOf(
  run: RunRecord,
  responses: readonly RunResponse[],
  elapsedSeconds: number,
  late = false
): TrialRoundResult | null {
  // a skill or domain trial (src/lib/play/server/trials.ts) is timed by its section's pace
  const section = trialSectionSchema.safeParse(
    run.scope?.startsWith("trial:") ? run.form.sections[0]?.subject : run.scope
  );
  const form = run.form.sections[0];
  if (!section.success || !form) return null;
  const ids = new Set(sectionQuestionIds(run, 0));
  const rows = responses.filter((r) => ids.has(r.questionId));
  const start: TrialStart = {
    ...(run.form.trial ?? nextStanding(null)),
    baseline: run.form.trial?.baseline ?? DEFAULT_BASELINE,
  };
  return scoreRound({
    section: section.data,
    start,
    limitSeconds: form.seconds ?? trialSeconds(section.data, start.multiplier, ids.size),
    elapsedSeconds,
    correct: rows.filter((r) => r.isCorrect).length,
    answered: rows.filter((r) => r.studentAnswer.trim() !== "").length,
    questions: ids.size,
    late,
  });
}

/** Pure: how long the round took, by the server's clock from its start to when its answers came in, less the
 *  grace a slow line is given. The device's own count is used only where it says longer. `over`: they came
 *  after the round's time. */
export function roundTime(
  run: Pick<RunRecord, "startedAt" | "form">,
  responses: readonly RunResponse[],
  deviceSeconds: number
): { seconds: number; over: boolean } {
  const started = Date.parse(run.startedAt);
  const handedIn = Math.max(...responses.map((r) => Date.parse(r.answeredAt)));
  const limit = run.form.sections[0]?.seconds;
  const took = handedIn - started;
  if (!Number.isFinite(took)) return { seconds: deviceSeconds, over: false };
  return {
    seconds: Math.max(deviceSeconds, Math.floor((took - TRIAL_GRACE_MS) / 1000)),
    over: !!limit && took > limit * 1000 + TRIAL_GRACE_MS,
  };
}

/** Whether Karman had every one of these answers before the round's time was up: kept as they were given
 *  (quiz_run_picks takes none after it), so a round whose hand in was held up by the line still counts whole. */
async function keptInTime(run: RunRecord, responses: readonly RunResponse[]): Promise<boolean> {
  const kept = await loadPicks(run.id);
  return responses.every(
    (r) => !r.studentAnswer.trim() || kept[r.questionId]?.answer?.trim() === r.studentAnswer.trim()
  );
}

/** After submitSection finished a time-trial run: store the round with the run's result, then
 *  (best effort) in time_trial_runs and against an open tutor-assigned trial. */
export async function finishTimeTrial(
  run: RunRecord,
  responses: readonly RunResponse[],
  elapsedSeconds: number
): Promise<RunRecord> {
  if (!run.completedAt || !run.result || run.result.trial) return run;
  const time = roundTime(run, responses, elapsedSeconds);
  const late = time.over && !(await keptInTime(run, responses));
  const trial = trialRoundOf(run, responses, time.seconds, late);
  if (!trial) return run;
  // a guarded write: never over a Second chance or coins saved on the run since (run-result.ts)
  const saved = await changeRunResult(run.id, run.studentId, (r) =>
    r.trial ? null : { ...r, trial }
  );
  // stored by another request already (its history row too): the run as it was saved
  if (!saved) return (await getOwnedRun(run.id, run.studentId)) ?? run;
  const result = saved;
  // a round with no answer in it is nobody's practice: no row in the history, and no homework done
  if (trial.answered > 0)
    await recordRound(run, trial).catch((error) =>
      console.error("[time trial] history row", error instanceof Error ? error.message : "")
    );
  return { ...run, result };
}

async function recordRound(run: RunRecord, trial: TrialRoundResult) {
  const db = createAdminClient() as unknown as SupabaseClient;
  const now = new Date().toISOString();
  // A tutor-assigned trial in this section that is open now counts as done with this round, unless it is one that
  // checks nothing off (student/time-trial.ts, counted).
  const { data: assigned } = await db
    .from("student_assignments")
    .select("id")
    .eq("student_id", run.studentId)
    .eq("kind", "time_trial")
    .eq("section", trial.section)
    .is("completed_at", null)
    .not("unlocked_at", "is", null)
    .lte("unlocked_at", now)
    .order("scheduled_for", { ascending: true })
    .limit(1);
  const assignmentId =
    trial.counted === false ? null : ((assigned?.[0]?.id as string | undefined) ?? null);
  // time_trial_runs keeps "goal" as the tightest pace the trials aim for (0.8x), so its
  // next_target >= goal check holds for every round.
  const { error } = await db.from("time_trial_runs").insert({
    student_id: run.studentId,
    assignment_id: assignmentId,
    section: trial.section,
    target_seconds: trial.limitSeconds,
    goal_seconds: trialSeconds(trial.section, TRIAL_FLOOR, trial.questions),
    elapsed_seconds: trial.elapsedSeconds,
    questions: trial.questions,
    correct: trial.correct,
    finished: trial.answered === trial.questions,
    beat: trial.held,
    reason: trial.held ? "beat" : trial.timeUp ? "unfinished" : "rushed",
    next_target_seconds: trialSeconds(trial.section, trial.nextMultiplier, trial.questions),
    started_at: run.startedAt,
  });
  if (error) throw new Error(error.message);
  if (assignmentId)
    await db
      .from("student_assignments")
      .update({ completed_at: now })
      .eq("id", assignmentId)
      .is("completed_at", null);
}

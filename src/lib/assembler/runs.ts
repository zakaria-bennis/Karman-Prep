/*
 * Server only. The quiz-run service: every flow (Daily 10 in daily-ten-run.ts, practice set, Domain quiz,
 * full-length test, diagnostic; time trials start in time-trial-run.ts) starts here from sealed
 * catalog snapshots, saves first answers, moves skill levels and writes the result. Answers are
 * graded on the server against the snapshot frozen at start; the browser never sees a key before
 * its answer is saved.
 */
import { z } from "zod";
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { awardForAnswer } from "@/lib/quiz/points";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import {
  NOT_STARTED,
  applyAnswer,
  applyMeasured,
  applyQuizSkill,
  effective,
  type LevelState,
} from "@/lib/levels/rules";
import { loadStoredLevels, saveLevels, skillStateOf } from "@/lib/levels/server";
import { creditOf, subSkillOfItem } from "@/lib/subskills/map";
import { getSubSkill, subSkillTitle, subSkillsOfSkill } from "@/lib/subskills/taxonomy";
import { streakDays } from "@/lib/daily-ten/day";
import { targetDifficulty } from "@/lib/daily-ten/select";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import {
  catalogSkill,
  loadAdmittedBank,
  questionFamily,
  skillsInDomain,
  skillsInSection,
} from "./bank";
import {
  DIAGNOSTIC_BLUEPRINT,
  assembleDiagnostic,
  assembleDomainQuiz,
  routeHarder,
  type Section,
} from "./forms";
import { assertNotProOnly, assertQuestionsLeft } from "./plan-gate";
import { COUNTED_RUN_KINDS } from "@/lib/plans";
import { practiceSetPool } from "./set-pool";
import { finishTimeTrial } from "./time-trial-run";
import { nextDiagnosticRun, recordDiagnosticResult } from "./diagnostic-record";
import {
  answeredInRuns,
  completeRun,
  dailyTenDaysRead,
  findOpenRun,
  getOwnedRun,
  insertResponses,
  insertResponsesReturning,
  insertRun,
  latestRunOfKind,
  loadResponses,
  tokensForRun,
  updateRun,
} from "./run-store";
import type { RunForm, RunRecord, RunResponse, RunView } from "./run-types";
import { timedSections } from "./timed-sections";
import { finishPlay, nextEndless, playOver } from "@/lib/play/server/play-runs";
import { sourceInRun } from "./variant-source";
import { topUpEndless } from "@/lib/play/server/generated";
import { diagnosticSectionScore, predictedTotal, sectionScore } from "./score";
import {
  buildView,
  gradeAgainst,
  isSectionDone,
  labelForSkill,
  nextAdaptive,
  reviewOf,
  sectionQuestionIds,
  snapshotMap,
  summarise,
} from "./run-view";

export const PRACTICE_SET_SIZE = 8;

const familyOf = (snap: CatalogDeliverySnapshot) =>
  questionFamily(snap.student as unknown as QuizQuestionWithChoices);

async function view(run: RunRecord): Promise<RunView> {
  return buildView(run, await loadResponses(run.id));
}

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

// Today's Daily 10 lives in daily-ten-run.ts; its callers still find it here.
export { openDailyTen, openDailyTenRun } from "./daily-ten-run";

/**
 * A practice set (PRACTICE_SET_SIZE questions) in one sub-skill (or a whole catalog skill), adaptive within the
 * set. Resumes an open one. A sub-skill serves only its own questions (src/lib/subskills/).
 */
export async function startPracticeSet(clerkId: string, setId: string): Promise<RunView> {
  const id = z.string().min(1).max(200).parse(setId);
  const sub = getSubSkill(id);
  const skill = catalogSkill(sub?.skillId ?? id);
  if (!skill) throw new Error("Practice session is unavailable");
  const scope = sub?.id ?? skill.id;
  const split = subSkillsOfSkill(skill.id).length > 1;
  const openRead = findOpenRun(clerkId, "practice-set", scope);
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadStoredLevels(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const open = await openRead;
  if (open) return view(open);
  const access = await accessRead;
  const [levels, history, bank] = await Promise.all([
    levelsRead,
    heard,
    loadAdmittedBank([skill.id], access.maxDifficulty, access.practiceSet, undefined, {
      answered: heard,
    }),
  ]);
  const inScope = (all: typeof bank.items) =>
    // a variant sits in its real question's sub-skill, so its family is never split
    sub && split ? all.filter((i) => subSkillOfItem(i, skill.id) === sub.id) : all;
  const items = inScope(bank.items);
  if (!items.length) {
    // a core plan's set may hold nothing here while level 7 does: say so, with the Pro lock
    await assertNotProOnly(
      access,
      async () => inScope((await loadAdmittedBank([skill.id], 7, false)).items).length > 0
    );
    throw new Error("No distinct approved questions are available");
  }
  // Freeze a pool spread across difficulty, never-answered questions first.
  const pool = practiceSetPool(items, history);
  const state = effective(
    sub ? (levels.get(sub.id) ?? NOT_STARTED) : skillStateOf(levels, skill.id),
    new Date()
  );
  const title = sub && split ? (subSkillTitle(sub.id) ?? skill.label) : skill.label;
  const size = Math.min(PRACTICE_SET_SIZE, pool.length, access.questionsLeft ?? PRACTICE_SET_SIZE);
  const form: RunForm = {
    title,
    grading: "instant",
    sections: [
      {
        key: "main",
        title,
        subject: skill.subject === "math" ? "math" : "reading",
        seconds: null,
        questionIds: [],
      },
    ],
    adaptive: {
      size,
      skillId: skill.id,
      startDifficulty: targetDifficulty(state.level, access.maxDifficulty),
      maxDifficulty: access.maxDifficulty,
    },
  };
  const run = await insertRun({
    studentId: clerkId,
    kind: "practice-set",
    runKey: `practice-set:${scope}:${crypto.randomUUID()}`,
    scope,
    form,
    snapshots: pool.map((id) => bank.snapshots.get(id)!),
    sequence: [],
    items,
  });
  return serveNext(run, [], history);
}

/** What the student answered before (answeredInRuns), when the caller has read it or is reading it. */
export type KnownHistory = Map<string, string> | Promise<Map<string, string>>;

/** Appends the next adaptive question to the set when the last one is answered. `history`: the
 *  student's earlier answers, when the caller already read them (or is reading them), so they are not
 *  read again (speed pass, 2026-12-03). */
export async function serveNext(
  run: RunRecord,
  responses: RunResponse[],
  history?: KnownHistory
): Promise<RunView> {
  const answered = new Set(responses.map((r) => r.questionId));
  const adaptive = run.form.adaptive;
  if (adaptive && run.sequence.every((id) => answered.has(id))) {
    let families = new Map(run.snapshots.map((s) => [s.binding.questionId, familyOf(s)]));
    const before = history ? await history : await answeredInRuns(run.studentId);
    // endless: a Math skill running low gets one more question, made on demand
    if (run.form.play?.mode === "endless" && !playOver(run, responses)) {
      const was = run;
      run = await topUpEndless(run, responses, families).catch(() => was);
      if (run !== was)
        families = new Map(run.snapshots.map((s) => [s.binding.questionId, familyOf(s)]));
    }
    // endless mode picks its own way (src/lib/play); a run that is over gets nothing more
    const next =
      run.form.play?.mode === "endless"
        ? playOver(run, responses)
          ? null
          : nextEndless(run, responses, families, before)
        : nextAdaptive(run, responses, before, families);
    if (next) {
      run = { ...run, sequence: [...run.sequence, next] };
      await updateRun(run.id, run.studentId, { sequence: run.sequence });
    } else if (run.sequence.length) {
      // The pool ran dry before ten: the set ends with what was answered.
      run = {
        ...run,
        form: {
          ...run.form,
          adaptive: { ...adaptive, size: run.sequence.length },
        },
      };
      await updateRun(run.id, run.studentId, { form: run.form });
    }
  }
  return buildView(run, responses);
}

/** About 12 questions across one Domain's skills. Resumes an open one. */
export async function startDomainQuiz(clerkId: string, domainId: string): Promise<RunView> {
  const domain = SKILL_DOMAINS.find((d) => d.id === z.string().max(60).parse(domainId));
  if (!domain) throw new Error("Practice session is unavailable");
  const openRead = findOpenRun(clerkId, "domain-quiz", domain.id);
  const accessRead = early(assertQuestionsLeft(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const open = await openRead;
  if (open) return view(open);
  const access = await accessRead;
  const [history, bank] = await Promise.all([
    heard,
    loadAdmittedBank(
      skillsInDomain(domain.id),
      access.maxDifficulty,
      access.practiceSet,
      undefined,
      {
        answered: heard,
      }
    ),
  ]);
  const picked = assembleDomainQuiz(bank.items, {
    domainId: domain.id,
    maxDifficulty: access.maxDifficulty,
    seed: `${clerkId}:${domain.id}:${Date.now()}`,
    answered: new Set(history.keys()),
  });
  if (!picked.length) throw new Error("No distinct approved questions are available");
  const ids = picked.map((i) => i.id).slice(0, access.questionsLeft ?? picked.length);
  const form: RunForm = {
    title: `${domain.label} quiz`,
    grading: "instant",
    sections: [
      {
        key: "main",
        title: domain.label,
        subject: domain.subject === "math" ? "math" : "reading",
        seconds: null,
        questionIds: ids,
      },
    ],
  };
  return view(
    await insertRun({
      studentId: clerkId,
      kind: "domain-quiz",
      runKey: `domain-quiz:${domain.id}:${crypto.randomUUID()}`,
      scope: domain.id,
      form,
      snapshots: ids.map((id) => bank.snapshots.get(id)!),
      sequence: ids,
      items: bank.items,
    })
  );
}

/** The diagnostic, drawn from the bank: one timed module per section. Resumes or shows its report. */
export async function startDiagnostic(clerkId: string): Promise<RunView> {
  const latest = await latestRunOfKind(clerkId, "diagnostic");
  const runKey = await nextDiagnosticRun(clerkId, latest);
  if (!runKey) return view(latest!);
  const seed = `${clerkId}:${runKey}`;
  const bank = await loadAdmittedBank(
    [...skillsInSection("reading"), ...skillsInSection("math")],
    5,
    false,
    undefined,
    { seed }
  );
  const built = assembleDiagnostic(bank.items, { seed });
  const parts = built.map((s) => ({
    section: s.section,
    first: s.items.map((i) => i.id),
    minutes: DIAGNOSTIC_BLUEPRINT[s.section].minutes,
  }));
  const ids = parts.flatMap((p) => p.first);
  if (ids.length < 20) throw new Error("No distinct approved questions are available");
  return view(
    await insertRun({
      studentId: clerkId,
      kind: "diagnostic",
      runKey,
      scope: null,
      form: { title: "Diagnostic", grading: "end", sections: timedSections(parts, false) },
      snapshots: ids.map((id) => bank.snapshots.get(id)!),
      sequence: [],
      items: bank.items,
    })
  );
}

export async function resumeRun(clerkId: string, runId: string): Promise<RunView> {
  const run = await getOwnedRun(z.string().uuid().parse(runId), clerkId);
  if (!run) throw new Error("Practice session is unavailable");
  const responses = await loadResponses(run.id);
  return run.form.adaptive && !run.completedAt
    ? serveNext(run, responses)
    : buildView(run, responses);
}

export const answerSchema = z
  .object({
    runId: z.string().uuid(),
    questionId: z.string().uuid(),
    answer: z.string().trim().min(1).max(200),
    seconds: z.number().int().min(0).max(86400),
    usedHint: z.boolean().default(false),
  })
  .strict();

/** Instant lanes: grade one answer, award tokens, move the skill's level. First answer wins.
 *  Speed pass, 2026-12-03: the reads an answer needs (the run, its answers, the plan's count, the
 *  levels, and for an adaptive run the student's earlier answers) are made at the same time, the
 *  saved answer comes back from its own write, and nothing is read twice. */
export async function answerQuestion(clerkId: string, raw: z.input<typeof answerSchema>) {
  const input = answerSchema.parse(raw);
  const quiet = <T>(read: Promise<T>) => (read.catch(() => undefined), read);
  const runRead = getOwnedRun(input.runId, clerkId);
  // the answers of a run that turns out not to be this student's are never looked at
  const responsesRead = quiet(loadResponses(input.runId));
  const levelsRead = quiet(loadStoredLevels(clerkId));
  // every instant run is a counted kind (COUNTED_RUN_KINDS); waited on only where it was before
  const accessRead = quiet(assertQuestionsLeft(clerkId));
  const run = await runRead;
  if (!run || run.form.grading !== "instant") throw new Error("Practice session is unavailable");
  // an adaptive run picks its next question from what the student has not answered before
  const historyRead =
    run.form.adaptive && !run.completedAt ? quiet(answeredInRuns(clerkId)) : undefined;
  const responses = await responsesRead;
  const snapshots = snapshotMap(run);
  const existing = responses.find((r) => r.questionId === input.questionId);
  const snap = snapshots.get(input.questionId);
  if (!snap) throw new Error("Question is not next in this session");
  if (existing)
    return { review: reviewOf(snap, existing), change: null, view: buildView(run, responses) };
  const ids = sectionQuestionIds(run, 0);
  const next = ids.find((id) => !responses.some((r) => r.questionId === id));
  if (run.completedAt || next !== input.questionId)
    throw new Error("Question is not next in this session");
  // Full-length tests and the diagnostic sit outside Free's 100 questions.
  if ((COUNTED_RUN_KINDS as readonly string[]).includes(run.kind)) await accessRead;
  const correct = gradeAgainst(input.answer, snap);
  // Levels live per sub-skill; the answer row keeps the catalog skill the question lives under. A
  // variant's level counts where its real question's would, from the real question the run kept
  // when it was built (variant-source.ts, map.ts creditOf).
  const skillId = snap.binding.catalogSkillId;
  const levelKey = creditOf(
    input.questionId,
    sourceInRun(run.form, input.questionId),
    skillId
  ).subSkillId;
  const levels = await levelsRead;
  const before = levels.get(levelKey) ?? NOT_STARTED;
  const now = new Date();
  // Domain quizzes move levels by the quiz rule when they finish; sets and the Daily 10 by runs.
  // A portal run moves the 72 skills' levels when it finishes (src/lib/play), not answer by answer.
  const moved =
    run.kind === "domain-quiz" || run.form.play
      ? null
      : applyAnswer(before, { correct, usedHint: input.usedHint, at: now });
  const response: RunResponse = {
    ordinal: responses.length,
    sectionKey: "main",
    questionId: input.questionId,
    skillId,
    difficulty: snap.student.difficulty_level,
    studentAnswer: input.answer,
    isCorrect: correct,
    usedHint: input.usedHint,
    seconds: input.seconds,
    answeredAt: now.toISOString(),
    levelBefore: effective(before, now).level,
    levelAfter: moved ? moved.state.level : effective(before, now).level,
  };
  // the row as saved comes back from the write; none when another tab saved this question first
  const written = (await insertResponsesReturning(run.id, [response])).find(
    (r) => r.questionId === input.questionId
  );
  const saved =
    written ?? (await loadResponses(run.id)).find((r) => r.questionId === input.questionId)!;
  if (saved.answeredAt !== response.answeredAt && saved.studentAnswer !== response.studentAnswer) {
    // Another tab saved first: keep its answer and do not move levels twice.
    return { review: reviewOf(snap, saved), change: null, view: await resumeRun(clerkId, run.id) };
  }
  // A portal run banks its coins when it finishes (src/lib/coins/earn.ts), not answer by answer.
  const [, points] = await Promise.all([
    moved ? saveLevels(clerkId, new Map([[levelKey, moved.state]])) : undefined,
    run.form.play
      ? (0 as const)
      : awardForAnswer({
          key: `run:${run.id}:${input.questionId}`,
          clerkId,
          correct,
          difficulty: snap.student.difficulty_level,
          skillId,
        }),
  ]);
  const all = [...responses, saved];
  let current = run;
  if (all.length >= (run.form.adaptive?.size ?? ids.length) || playOver(run, all))
    current = await finishRun(run, all);
  return {
    review: reviewOf(snap, saved, points),
    change:
      moved?.change && moved.change.to > moved.change.from
        ? { skill: labelForSkill(levelKey), ...moved.change }
        : null,
    view: current.completedAt
      ? buildView(current, all)
      : await serveNext(current, all, historyRead),
  };
}

export const sectionSchema = z
  .object({
    runId: z.string().uuid(),
    sectionKey: z.string().min(1).max(8),
    answers: z.record(z.string().uuid(), z.string().max(200)),
    seconds: z.number().int().min(0).max(86400),
    /** Seconds spent on each question, timed on the device. Without it the section's time is
     *  split evenly, which once filled the Mistake Log with identical times. */
    times: z.record(z.string().uuid(), z.number().int().min(0).max(86400)).optional(),
  })
  .strict();

/** Timed lanes: grade a whole section when it is submitted (or its time runs out). */
export async function submitSection(
  clerkId: string,
  raw: z.input<typeof sectionSchema>
): Promise<RunView> {
  const input = sectionSchema.parse(raw);
  let run = await getOwnedRun(input.runId, clerkId);
  if (!run || run.form.grading !== "end") throw new Error("Practice session is unavailable");
  const responses = await loadResponses(run.id);
  const index = run.form.sections.findIndex((s) => s.key === input.sectionKey);
  const answered = new Set(responses.map((r) => r.questionId));
  if (index < 0 || run.completedAt) return buildView(run, responses);
  if (isSectionDone(run, index, answered)) return buildView(run, responses);
  const firstOpen = run.form.sections.findIndex((_, i) => !isSectionDone(run!, i, answered));
  if (firstOpen !== index) throw new Error("Question is not next in this session");
  const snapshots = snapshotMap(run);
  const now = new Date().toISOString();
  const ids = sectionQuestionIds(run, index);
  const per = Math.round(input.seconds / Math.max(1, ids.length));
  const rows: RunResponse[] = ids
    .filter((id) => !answered.has(id))
    .map((id, i) => {
      const snap = snapshots.get(id)!;
      const answer = (input.answers[id] ?? "").trim();
      return {
        ordinal: responses.length + i,
        sectionKey: input.sectionKey,
        questionId: id,
        skillId: snap.binding.catalogSkillId,
        difficulty: snap.student.difficulty_level,
        studentAnswer: answer,
        isCorrect: gradeAgainst(answer, snap),
        usedHint: false,
        seconds: input.times ? (input.times[id] ?? 0) : per,
        answeredAt: now,
        levelBefore: null,
        levelAfter: null,
      };
    });
  await insertResponses(run.id, rows);
  const all = await loadResponses(run.id);
  // Route the next Module 2 by this module's right answers.
  const routed = run.form.sections.map((s) => {
    if (!s.variants || s.variants.route || s.variants.routeFrom !== input.sectionKey) return s;
    const right = all.filter((r) => r.sectionKey === input.sectionKey && r.isCorrect).length;
    return {
      ...s,
      variants: {
        ...s.variants,
        route: routeHarder(s.subject, right) ? ("harder" as const) : ("easier" as const),
      },
    };
  });
  if (routed.some((s, i) => s !== run!.form.sections[i])) {
    run = { ...run, form: { ...run.form, sections: routed } };
    await updateRun(run.id, clerkId, { form: run.form });
  }
  const done = new Set(all.map((r) => r.questionId));
  if (run.form.sections.every((_, i) => isSectionDone(run!, i, done))) {
    run = await finishRun(run, all);
    if (run.kind === "time-trial") run = await finishTimeTrial(run, all, input.seconds);
  }
  return buildView(run, all);
}

/** Writes the result once: levels for the kind's rule, tokens, streak, predicted scores. */
async function finishRun(run: RunRecord, responses: RunResponse[]): Promise<RunRecord> {
  if (run.completedAt) return run;
  const now = new Date();
  const levels = await loadStoredLevels(run.studentId);
  const changed = new Map<string, LevelState>();
  const bySkill = new Map<string, RunResponse[]>();
  const keyOf = (r: RunResponse) =>
    creditOf(r.questionId, sourceInRun(run.form, r.questionId), r.skillId).subSkillId;
  for (const r of responses) bySkill.set(keyOf(r), [...(bySkill.get(keyOf(r)) ?? []), r]);
  const moves = new Map<string, { from: number; to: number }>();
  if (run.kind === "domain-quiz" || run.kind === "full-test" || run.kind === "diagnostic") {
    for (const [skillId, rows] of bySkill) {
      const before = levels.get(skillId) ?? NOT_STARTED;
      const from = effective(before, now).level;
      const state =
        run.kind === "domain-quiz"
          ? applyQuizSkill(
              before,
              rows.map((r) => ({ correct: r.isCorrect, usedHint: r.usedHint })),
              now
            ).state
          : applyMeasured(before, rows.length, now);
      changed.set(skillId, state);
      moves.set(skillId, { from, to: state.level });
    }
    await saveLevels(run.studentId, changed);
  }
  const withMoves = responses.map((r) => {
    const m = moves.get(keyOf(r));
    return m
      ? {
          ...r,
          levelBefore: m.from as RunResponse["levelBefore"],
          levelAfter: m.to as RunResponse["levelAfter"],
        }
      : r;
  });
  const result = summarise(run, withMoves, await tokensForRun(run.id, run.studentId), keyOf);
  if (run.kind === "full-test" || run.kind === "diagnostic") {
    const scored = (section: Section) => {
      const keys = run.form.sections.filter((s) => s.subject === section).map((s) => s.key);
      const rows = (key: string | undefined) =>
        responses
          .filter((r) => r.sectionKey === key)
          .map((r) => ({ difficulty: r.difficulty, correct: r.isCorrect }));
      return run.kind === "full-test"
        ? sectionScore({ section, module1: rows(keys[0]), module2: rows(keys[1]) })
        : diagnosticSectionScore(rows(keys[0]));
    };
    const reading = scored("reading");
    const math = scored("math");
    result.predicted = { reading, math, total: predictedTotal({ reading, math }) };
  }
  if (run.kind === "daily-ten") {
    const days = await dailyTenDaysRead(run.studentId);
    const day = run.scope ?? run.runKey.replace("daily-ten:", "");
    // unread: no streak now (the ending shows none); its coins wait unpaid (play/server/unpaid-coins.ts)
    if (days) result.streak = streakDays([...days, day], day);
  }
  // a portal run (or a Daily 10): the 72 skills' levels, the coins, the endless run's best
  if (run.form.play) result.play = await finishPlay(run, responses, result);
  const completedAt = now.toISOString();
  // finished by another request first (two tabs): its result stands, read as it is
  if (!(await completeRun(run.id, run.studentId, completedAt, result)))
    return (await getOwnedRun(run.id, run.studentId)) ?? run;
  if (run.kind === "diagnostic" && result.predicted)
    await recordDiagnosticResult(run.studentId, result.predicted, completedAt);
  return { ...run, completedAt, result };
}

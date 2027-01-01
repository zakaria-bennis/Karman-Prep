/*
 * Server only. The quiz-run service: every flow (Daily 10 in daily-ten-run.ts, practice set, Domain quiz,
 * diagnostic; time trials start in time-trial-run.ts) starts here from sealed
 * catalog snapshots, saves first answers, moves skill levels and writes the result. Answers are
 * graded on the server against the snapshot frozen at start; the browser never sees a key before
 * its answer is saved.
 */
import { z } from "zod";
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { awardForAnswer } from "@/lib/quiz/points";
import { NOT_STARTED, applyAnswer, effective } from "@/lib/levels/rules";
import { loadStoredLevels, saveLevels, skillStateOf } from "@/lib/levels/server";
import { creditOf, subSkillOfItem } from "@/lib/subskills/map";
import { getSubSkill, subSkillTitle, subSkillsOfSkill } from "@/lib/subskills/taxonomy";
import { targetDifficulty } from "@/lib/daily-ten/select";
import { catalogSkill, loadAdmittedBank, loadAdmittedByIds, skillsInDomain } from "./bank";
import { DIAGNOSTIC_BLUEPRINT, assembleDiagnostic, assembleDomainQuiz, routeHarder } from "./forms";
import { inHandInTurn } from "./hand-in-turn";
import { assertAnswerPace, assertTrialPace } from "./pace-guard";
import { isMistakeSet, mayFinish } from "./begun-run";
import { withBlanks } from "./mistake-set-run";
import { PlanLimitError, assertNotProOnly, assertQuestionsLeft } from "./plan-gate";
import { idsThatFit, saveInTurn } from "./plan-room";
import { COUNTED_RUN_KINDS } from "@/lib/plans";
import { practiceSetPool } from "./set-pool";
import { finishTimeTrial } from "./time-trial-run";
import { nextDiagnosticRun } from "./diagnostic-record";
import {
  answeredInRuns,
  findOpenRun,
  getOwnedRun,
  getRunToAnswer,
  insertResponses,
  insertResponsesReturning,
  insertRun,
  insertRunOnce,
  latestRunOfKind,
  loadResponses,
  updateRun,
} from "./run-store";
import type { RunForm, RunRecord, RunResponse, RunView } from "./run-types";
import { timedSections } from "./timed-sections";
import { nextEndless, playOver } from "@/lib/play/server/play-runs";
import { assertPracticeOn } from "@/lib/play/server/practice-gate";
import { finishIfDue, finishRun, isDue, viewAfterFinish } from "./finish-run";
import { answersToGrade, loadPicks, openView } from "./run-picks";
import { sourceInRun } from "./variant-source";
import { topUpEndless } from "@/lib/play/server/generated";
import { pool72, sampleTagged } from "@/lib/play/server/pool72";
import type { Allowed } from "@/lib/play/server/student-id";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  gradeAgainst,
  isCloseTo,
  isSectionDone,
  labelForSkill,
  nextAdaptive,
  reviewOf,
  sectionQuestionIds,
  snapshotMap,
} from "./run-view";
import { CLOSE } from "@/lib/quiz-session";
import { drawRun } from "./run-draw";
import { familyOf } from "./run-cards";
import { withQuestions } from "./run-questions";

export const PRACTICE_SET_SIZE = 8;

async function view(run: RunRecord): Promise<RunView> {
  return openView(run, withBlanks(run, await loadResponses(run.id)));
}

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

// Today's Daily 10 lives in daily-ten-run.ts; its callers still find it here.
export { openDailyTen, openDailyTenRun } from "./daily-ten-run";

/**
 * A practice set (PRACTICE_SET_SIZE questions) in one sub-skill (or a whole catalog skill), adaptive within the
 * set. Resumes an open one. A sub-skill serves only its own questions (src/lib/subskills/).
 */
export async function startPracticeSet(
  clerkId: string,
  setId: string,
  allowed?: Allowed
): Promise<RunView> {
  const id = z.string().min(1).max(200).parse(setId);
  const sub = getSubSkill(id);
  const skill = catalogSkill(sub?.skillId ?? id);
  if (!skill) throw new Error("Practice session is unavailable");
  const scope = sub?.id ?? skill.id;
  const split = subSkillsOfSkill(skill.id).length > 1;
  const openRead = early(findOpenRun(clerkId, "practice-set", scope));
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadStoredLevels(clerkId));
  const heard = early(answeredInRuns(clerkId));
  await allowed;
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
    ready: (draft) => withNext(draft, [], history),
  });
  return drawRun(run, []);
}

/** What the student answered before (answeredInRuns), when the caller has read it or is reading it. */
export type KnownHistory = Map<string, string> | Promise<Map<string, string>>;

/** The run with its next adaptive question added, when the last one is answered; the same run otherwise.
 *  Saves nothing. `history`: the student's earlier answers, when the caller already read them (or is
 *  reading them), so they are not read again (speed pass, 2026-12-03). */
export async function withNext(
  run: RunRecord,
  responses: RunResponse[],
  history?: KnownHistory
): Promise<RunRecord> {
  const answered = new Set(responses.map((r) => r.questionId));
  const adaptive = run.form.adaptive;
  if (!adaptive || !run.sequence.every((id) => answered.has(id))) return run;
  const before = history ? await history : await answeredInRuns(run.studentId);
  const familiesOf = (r: RunRecord) =>
    new Map(r.snapshots.map((s) => [s.binding.questionId, familyOf(s)]));
  // endless mode picks its own way (src/lib/play)
  const endless = run.form.play?.mode === "endless";
  let now = run;
  // endless: a Math skill running low gets one more question, made on demand
  if (endless && !playOver(run, responses))
    now = await topUpEndless(run, responses, familiesOf(run)).catch(() => run);
  const families = familiesOf(now);
  // a run that is over gets nothing more
  const next = endless
    ? playOver(now, responses)
      ? null
      : nextEndless(now, responses, families, before)
    : nextAdaptive(now, responses, before, families);
  if (next) return { ...now, sequence: [...now.sequence, next] };
  if (!now.sequence.length) return now;
  // The pool ran dry before ten: the set ends with what was answered.
  return {
    ...now,
    form: { ...now.form, adaptive: { ...adaptive, size: now.sequence.length } },
  };
}

/** The run's page with its next question served (withNext), which is saved, in one write. */
async function serveNext(
  run: RunRecord,
  responses: RunResponse[],
  history?: KnownHistory,
  from = 0
): Promise<RunView> {
  const now = await withNext(run, responses, history);
  // its words are read while its place is saved
  const drawn = early(drawRun(now, responses, from));
  if (now !== run)
    await updateRun(run.id, run.studentId, {
      ...(now.sequence !== run.sequence ? { sequence: now.sequence } : {}),
      ...(now.form !== run.form ? { form: now.form } : {}),
      ...(now.snapshots !== run.snapshots ? { snapshots: now.snapshots } : {}),
    });
  return drawn;
}

/** A Domain quiz: about 12 questions across one Domain's skills. Resumes an open one. It is a portal activity
 *  (`form.play`), so its finish moves the Library skills' levels and banks coins (play/server/plan-play.ts). */
export async function startDomainQuiz(
  clerkId: string,
  domainId: string,
  allowed?: Allowed
): Promise<RunView> {
  const domain = SKILL_DOMAINS.find((d) => d.id === z.string().max(60).parse(domainId));
  if (!domain) throw new Error("Practice session is unavailable");
  const openRead = early(findOpenRun(clerkId, "domain-quiz", domain.id));
  const accessRead = early(assertQuestionsLeft(clerkId));
  const heard = early(answeredInRuns(clerkId));
  await allowed;
  const open = await openRead;
  if (open) {
    if (open.form.play) return view(open);
    // begun before a Domain quiz was a portal activity (2026-12-31): it finishes as one
    const form: RunForm = { ...open.form, play: { mode: "set" } };
    await updateRun(open.id, clerkId, { form });
    return view({ ...open, form });
  }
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
    play: { mode: "set", practiceSet: access.practiceSet },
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
  // its key is new, so the run is made here and has no answers to read
  return drawRun(
    await insertRun({
      studentId: clerkId,
      kind: "domain-quiz",
      runKey: `domain-quiz:${domain.id}:${crypto.randomUUID()}`,
      scope: domain.id,
      form,
      snapshots: ids.map((id) => bank.snapshots.get(id)!),
      sequence: ids,
      items: bank.items,
    }),
    []
  );
}

/** The diagnostic, drawn from the bank: one timed module per section. Resumes or shows its report. */
/** How many questions of each of the skills the level check chooses from. */
const DIAGNOSTIC_SAMPLE_PER_SKILL = 5;

export async function startDiagnostic(clerkId: string, allowed?: Allowed): Promise<RunView> {
  const latestRead = early(latestRunOfKind(clerkId, "diagnostic"));
  // before the next line, which can use up a retake
  await allowed;
  const latest = await latestRead;
  const runKey = await nextDiagnosticRun(clerkId, latest);
  if (!runKey) return view(latest!);
  const seed = `${clerkId}:${runKey}`;
  // Two short steps, not one grouped read: a few question ids of every skill (primary-key reads),
  // then one read of only those questions, which runs the full gate on each. The grouped read of a
  // whole section took 3 to 8.5 s against the live database and was cancelled at its 8 s limit, so
  // the check never started; this way took 0.4 to 2.6 s and then 1.0 to 1.6 s (timed 2026-12-21,
  // four runs, from a laptop).
  // A cold first request can lose some of the skills small reads, which left too few questions and showed
  // the student an error that a second press cleared (founder, 2026-12-21: "I don't want to face this
  // screen ever"). So a short draw is made again here, up to three times, before anything is said.
  const draw = async () => {
    const sampled = await sampleTagged(
      SKILLS72.map((s) => s.id),
      DIAGNOSTIC_SAMPLE_PER_SKILL
    );
    const bank = sampled
      ? await loadAdmittedByIds([...sampled.keys()], 5, false, { seed })
      : // no question is tagged yet: the sampled pool of each section, as before
        await Promise.all(
          (["Reading and Writing", "Math"] as const).map((section) =>
            pool72(
              SKILLS72.filter((s) => s.section === section).map((s) => s.id),
              5,
              false,
              3,
              { seed }
            )
          )
        ).then((halves) => ({
          items: halves.flatMap((h) => h.items),
          snapshots: new Map(halves.flatMap((h) => [...h.snapshots])),
        }));
    const built = assembleDiagnostic(bank.items, { seed });
    const parts = built.map((s) => ({
      section: s.section,
      first: s.items.map((i) => i.id),
      minutes: DIAGNOSTIC_BLUEPRINT[s.section].minutes,
    }));
    const ids = parts.flatMap((p) => p.first);
    return { sampled, bank, parts, ids };
  };
  const full = Object.values(DIAGNOSTIC_BLUEPRINT).reduce(
    (n, part) => n + part.domains.reduce((m, d) => m + d.count, 0),
    0
  );
  let drawn: Awaited<ReturnType<typeof draw>> | null = null;
  let failed: unknown = null;
  for (let attempt = 0; attempt < 3 && (drawn?.ids.length ?? 0) < full; attempt++) {
    try {
      const next = await draw();
      if (next.ids.length > (drawn?.ids.length ?? -1)) drawn = next;
    } catch (error) {
      failed = error;
    }
  }
  if (!drawn) throw failed ?? new Error("No distinct approved questions are available");
  const { sampled, bank, parts, ids } = drawn;
  if (ids.length < 20) throw new Error("No distinct approved questions are available");
  const { run, made } = await insertRunOnce({
    studentId: clerkId,
    kind: "diagnostic",
    runKey,
    scope: null,
    form: {
      title: "Level check",
      grading: "end",
      sections: timedSections(parts, false),
      ...(sampled
        ? {
            skills72: Object.fromEntries(
              ids.flatMap((id) => (sampled.has(id) ? [[id, sampled.get(id)!]] : []))
            ),
          }
        : {}),
    },
    snapshots: ids.map((id) => bank.snapshots.get(id)!),
    sequence: [],
    items: bank.items,
  });
  // a check made now has no answers yet; one another tab made a moment ago may
  return made ? drawRun(run, []) : view(run);
}

export async function resumeRun(clerkId: string, runId: string): Promise<RunView> {
  const run = await getOwnedRun(z.string().uuid().parse(runId), clerkId);
  if (!run) throw new Error("Practice session is unavailable");
  const responses = withBlanks(run, await loadResponses(run.id));
  // all answered but not finished (a finish that failed or stopped): finished now
  const current = await finishIfDue(run, responses);
  if (current.completedAt || isDue(current, responses)) return viewAfterFinish(current, responses);
  await assertPracticeOn(current, responses);
  return current.form.adaptive ? serveNext(current, responses) : openView(current, responses);
}

/** The page after an answer that was saved before. The last one, after a finish that failed: finished now. Sent
 *  twice in one moment: its next question, which the other request may not have saved yet, is the same one here
 *  (an endless run makes its own, so there the page asks again). */
async function viewOfSaved(run: RunRecord, responses: RunResponse[]): Promise<RunView> {
  const now = await finishIfDue(run, responses);
  const over = now.completedAt || isDue(now, responses) || now.form.play?.mode === "endless";
  return over ? viewAfterFinish(now, responses) : serveNext(now, responses);
}

export const answerSchema = z
  .object({
    runId: z.string().uuid(),
    questionId: z.string().uuid(),
    answer: z.string().trim().min(1).max(200),
    seconds: z.number().int().min(0).max(86400),
    usedHint: z.boolean().default(false),
    /** How many of the run's questions the screen has, in order: only what comes after is sent back. */
    have: z.number().int().min(0).max(400).default(0),
  })
  .strict();

/** Instant lanes: grade one answer, award tokens, move the skill's level. First answer wins.
 *  Speed pass, 2026-12-03: the reads an answer needs (the run, its answers, the plan's count, the
 *  levels, and for an adaptive run the student's earlier answers) are made at the same time, the
 *  saved answer comes back from its own write, and nothing is read twice. */
export async function answerQuestion(
  clerkId: string,
  raw: z.input<typeof answerSchema>,
  allowed?: Allowed
) {
  const input = answerSchema.parse(raw);
  // First, for it reads twice over and a Worker has six requests open at once. Every instant run is a
  // counted kind (COUNTED_RUN_KINDS); waited on only where it was before.
  const accessRead = early(assertQuestionsLeft(clerkId));
  const runRead = early(getRunToAnswer(input.runId, clerkId, input.questionId));
  const levelsRead = early(loadStoredLevels(clerkId));
  await allowed;
  const read = await runRead;
  const run = read?.run;
  if (!run || run.form.grading !== "instant") throw new Error("Practice session is unavailable");
  // an adaptive run picks its next question from what the student has not answered before
  const historyRead =
    run.form.adaptive && !run.completedAt ? early(answeredInRuns(clerkId)) : undefined;
  const { responses } = read;
  const existing = responses.find((r) => r.questionId === input.questionId);
  const snap = snapshotMap(run).get(input.questionId);
  if (!snap) throw new Error("Question is not next in this session");
  if (existing)
    return {
      review: reviewOf(snap, existing),
      change: null,
      view: await viewOfSaved(run, responses),
    };
  const ids = sectionQuestionIds(run, 0);
  const next = ids.find((id) => !responses.some((r) => r.questionId === id));
  if (run.completedAt || next !== input.questionId)
    throw new Error("Question is not next in this session");
  await assertPracticeOn(run, responses);
  // Full-length tests and the diagnostic sit outside Free's 50 questions; work already begun is finished.
  const counted = (COUNTED_RUN_KINDS as readonly string[]).includes(run.kind);
  // The same answer sent twice at once: when the first one used the plan's last question, the second is
  // given what was saved, never the upgrade message.
  const sentTwice = async (error: unknown) => {
    const saved =
      error instanceof PlanLimitError &&
      (await loadResponses(run.id)).find((r) => r.questionId === input.questionId);
    if (!saved) throw error;
    return {
      review: reviewOf(snap, saved),
      change: null,
      view: await resumeRun(clerkId, run.id),
    };
  };
  let access: Awaited<typeof accessRead> | null = null;
  try {
    if (counted && !mayFinish(run, responses.length)) access = await accessRead;
  } catch (error) {
    return sentTwice(error);
  }
  // nothing is kept: the student types it again
  if (isCloseTo(input.answer, snap)) return CLOSE;
  const correct = gradeAgainst(input.answer, snap);
  // the server's own note too: the page forgets an opened hint when it is reloaded
  const usedHint = input.usedHint || !!run.hintsTaken?.[input.questionId];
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
  // A portal run moves the skills' levels when it finishes (src/lib/play), not answer by answer.
  const moved = run.form.play ? null : applyAnswer(before, { correct, usedHint, at: now });
  const response: RunResponse = {
    ordinal: responses.length,
    sectionKey: "main",
    questionId: input.questionId,
    skillId,
    difficulty: snap.student.difficulty_level,
    studentAnswer: input.answer,
    isCorrect: correct,
    usedHint,
    seconds: input.seconds,
    answeredAt: now.toISOString(),
    levelBefore: effective(before, now).level,
    levelAfter: moved ? moved.state.level : effective(before, now).level,
  };
  // the row as saved comes back from the write; none when another tab saved this question first
  let rows: RunResponse[];
  try {
    rows = await saveInTurn(clerkId, access, () => insertResponsesReturning(run.id, [response]));
  } catch (error) {
    return sentTwice(error);
  }
  const written = rows.find((r) => r.questionId === input.questionId);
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
  const current = isDue(run, all) ? (await finishRun(run, all)).run : run;
  return {
    review: reviewOf(snap, saved, points),
    change:
      moved?.change && moved.change.to > moved.change.from
        ? { skill: labelForSkill(levelKey), ...moved.change }
        : null,
    // finished, or every answer in and its finish still being saved: never another question
    view:
      current.completedAt || isDue(current, all)
        ? await viewAfterFinish(current, all, input.have)
        : await serveNext(current, all, historyRead, input.have),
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
    /** When each answer was given (kept-answers.ts): with two devices the later one is graded. */
    given: z.record(z.string().uuid(), z.string().datetime({ offset: true })).optional(),
  })
  .strict();

/** A run set aside for good (run-store.ts, abandonOpenRun), or gone. */
const setAside = (run: RunRecord | null) => !run || !!run.scope?.startsWith("abandoned:");

/** Handed in whole, and its questions count toward a plan's limit: a time trial, a mistake set. */
const countsAtHandIn = (run: RunRecord) => run.kind === "time-trial" || run.kind === "practice-set";

/** Lanes graded at their end: grade a whole section when it is submitted (or its time runs out). */
export async function submitSection(
  clerkId: string,
  raw: z.input<typeof sectionSchema>
): Promise<RunView> {
  const input = sectionSchema.parse(raw);
  const run = await getOwnedRun(input.runId, clerkId);
  // one that counts toward the plan is read again in its turn, as the one before it left things
  return run && countsAtHandIn(run)
    ? inHandInTurn(clerkId, async () =>
        gradeSection(clerkId, input, await getOwnedRun(run.id, clerkId))
      )
    : gradeSection(clerkId, input, run);
}

async function gradeSection(
  clerkId: string,
  input: z.output<typeof sectionSchema>,
  run: RunRecord | null
): Promise<RunView> {
  // a time trial set aside as abandoned (time-trial-run.ts, abandonStaleTrial) is over: a second tab
  // still holding it is refused outright, with no round recorded and no coins
  if (!run || run.form.grading !== "end" || setAside(run))
    throw new Error("Practice session is unavailable");
  const [saved, picks] = await Promise.all([loadResponses(run.id), loadPicks(run.id)]);
  const responses = withBlanks(run, saved);
  const index = run.form.sections.findIndex((s) => s.key === input.sectionKey);
  const answered = new Set(responses.map((r) => r.questionId));
  if (index < 0 || run.completedAt) return drawRun(run, responses);
  if (isSectionDone(run, index, answered))
    return viewAfterFinish(await finishIfDue(run, responses), responses);
  const firstOpen = run.form.sections.findIndex((_, i) => !isSectionDone(run!, i, answered));
  if (firstOpen !== index) throw new Error("Question is not next in this session");
  const asked = sectionQuestionIds(run, index);
  const answers = answersToGrade(asked, input, picks);
  const mistakeSet = isMistakeSet(run);
  // graded while the plan has questions left, at a pace a person could sit. A mistake set was begun once it has
  // an answer, and it is then graded whole
  const begun = asked.filter((id) => answers[id]).length;
  const [access] = countsAtHandIn(run)
    ? await Promise.all([
        mayFinish(run, responses.length || begun) ? null : assertQuestionsLeft(clerkId),
        run.kind === "time-trial" ? assertTrialPace(clerkId) : assertAnswerPace(clerkId),
      ])
    : [null];
  const now = new Date().toISOString();
  const per = Math.round(input.seconds / Math.max(1, asked.length));
  // A round opened when the plan had more questions left is graded on those that still fit, the ones the
  // student answered first; the round then holds only these. Saved before the answers are, so a hand in
  // sent again grades the same ones.
  const fit =
    access &&
    !mistakeSet &&
    (await idsThatFit(
      clerkId,
      access,
      asked.filter((id) => !answered.has(id)).sort((a, b) => +!answers[a] - +!answers[b])
    ));
  const ids = fit ? asked.filter((id) => answered.has(id) || fit.has(id)) : asked;
  if (ids.length < asked.length) {
    const sections = run.form.sections.map((s, i) =>
      i === index ? { ...s, questionIds: ids } : s
    );
    run = { ...run, form: { ...run.form, sections } };
    await updateRun(run.id, clerkId, { form: run.form });
  }
  // a mistake left blank stays as it was: no answer is saved for it (mistake-set-run.ts)
  const blank = mistakeSet ? ids.filter((id) => !answered.has(id) && !answers[id]) : [];
  // kept with their words, for the grading here and the view after it
  run = await withQuestions(run, ids);
  const snapshots = snapshotMap(run);
  const rows: RunResponse[] = ids
    .filter((id) => !answered.has(id) && !blank.includes(id))
    .map((id, i) => {
      const snap = snapshots.get(id)!;
      const answer = answers[id];
      return {
        ordinal: mistakeSet ? asked.indexOf(id) : responses.length + i,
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
  // after the answers are in: a hand in that stopped between the two is simply sent again
  if (blank.length) {
    run = { ...run, form: { ...run.form, blank } };
    await updateRun(run.id, clerkId, { form: run.form });
  }
  // set aside by another tab's Start while this submit was on its way: nothing is finished, so
  // nothing is scored, recorded or paid
  if (run.kind === "time-trial" && setAside(await getOwnedRun(run.id, clerkId)))
    throw new Error("Practice session is unavailable");
  const all = withBlanks(run, await loadResponses(run.id));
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
  if (isDue(run, all)) {
    const done = await finishRun(run!, all);
    run = done.run;
    // only the request that finished the run stores a time trial's round
    if (done.won && run.kind === "time-trial") run = await finishTimeTrial(run, all, input.seconds);
  }
  return viewAfterFinish(run, all);
}

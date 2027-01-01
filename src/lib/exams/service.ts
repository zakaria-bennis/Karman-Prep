/*
 * Server only. Everything an exam sitting does: the exam list, the start, saving answers with times, submitting a part, routing Module 2, the break, and the result. Each call first brings the sitting up
 * to `now` (`advance`): a module that ran out of time is closed and graded with the answers saved so far,
 * Module 2 is routed, Math starts when the break is over, and a finished exam gets its result. So leaving
 * the page never pauses the clock, and coming back always lands where the exam would be.
 */
import type { ExamPath } from "@/lib/quiz/signals";
import { toCatalogStudentQuestion } from "@/lib/catalog-practice/delivery-contract";
import { scoredResult } from "./scored-result";
import type { StudentQuizQuestion } from "@/types/quiz";
import {
  MODULE_INFO,
  MODULE_ORDER,
  SECTION_TITLE,
  acceptsAnswers,
  closeModule,
  endTime,
  finishedOn,
  hasTimeLeft,
  startsAfter,
  minutesUsed,
  moduleOf,
  newPlan,
  routeModule2,
  stageOf,
  startAfterBreak,
  type ExamSection,
  type ModuleKey,
  type PlannedModule,
  type SittingPlan,
} from "./plan";
import { rowsFor, saveOpen } from "./answers";
import { gradedAnswers, gradeModule } from "./grading";
import { keepLate } from "./keep-late";
import { leftToFix } from "./left-to-fix";
import { questionReader, type ReadQuestions } from "./question-reader";
import { unservableIds, type ExamQuestion } from "./questions";
import { MODULE_SHAPE } from "@/lib/sat-engine/blueprint";
import { rememberSoon } from "@/lib/portal/characters-kept";
import { dayKey } from "@/lib/student/streak";
import { readNotes } from "@/lib/student-memory/store";
import { heldSkills } from "./held";
import { examHistory } from "./history";
import { runningExam, runningWords, stillRuns } from "./running";
import { buildResult, chooseRoute, type ExamResult } from "./result";
import {
  completePicks,
  completeSitting,
  deleteSitting,
  findSitting,
  formBuiltAt,
  formNumbers,
  insertSitting,
  loadForm,
  openPicks,
  readResponses,
  savePlan,
  sittingById,
  paceNorms,
  sittingsOf,
  studentFacts,
  type ResponseRow,
  type SittingRecord,
} from "./store";
import { FALLBACK_TIME_ZONE, holdWords, validTimeZone } from "./start-rule";
import { holdView, startState, weekView, type HoldView, type WeekView } from "./start-state";
import { examLevel, examName, examOrder, type ExamLevel } from "./placement";
import { nextExam, tutorPick } from "./tutor-pick";
import { examsOnPlan } from "./plan-exams";
import { examLimitWords } from "@/lib/portal/locks";
import type { PlanId } from "@/lib/plans/catalog";

export class ExamError extends Error {
  constructor(
    message: string,
    /** "week": three exams in the last 7 days. "session": a class or session is today. "limit": the
     *  exam is beyond the plan. "running": another exam, `form`, still has time on its clock. */
    readonly kind:
      | "week"
      | "session"
      | "order"
      | "limit"
      | "missing"
      | "late"
      | "running"
      | "state" = "state",
    readonly form?: number
  ) {
    super(message);
    this.name = "ExamError";
  }
}

export type ExamAnswerInput = {
  questionId: string;
  answer: string | null;
  seconds: number;
  changes: number;
  flagged: boolean;
  path?: ExamPath | null;
  /** When it was given, on the server's clock; null when never answered. */
  answeredAt?: string | null;
};

export type ModuleView = {
  key: ModuleKey;
  section: ExamSection;
  number: 1 | 2;
  title: string;
  questions: StudentQuizQuestion[];
  saved: Record<
    string,
    {
      answer: string | null;
      flagged: boolean;
      seconds: number;
      changes: number;
      answeredAt?: string | null;
    }
  >;
  deadline: string;
  seconds: number;
};

export type SittingView =
  | { stage: "module"; sittingId: string; form: number; serverNow: string; module: ModuleView }
  | { stage: "break"; sittingId: string; form: number; serverNow: string; endsAt: string }
  | {
      stage: "done";
      sittingId: string;
      form: number;
      serverNow: string;
      result: ExamResult;
      left: number | null; // its missed questions still to put right; null when that could not be read
    };

export type Access = {
  /** The test switch is on and this caller may use it (an admin). */
  testSwitch: boolean;
  /** The student's plan, for the upgrade words when an exam is beyond it. */
  planId: PlanId;
  /** A Cohort seat that has not opened yet, and when it does: said where a larger plan is offered. */
  cohortOpens?: { at: string | null; full?: true };
  /** Numbered exams the plan opens (Free 0, Practice 5, Pro 20; the placement exam is outside it);
   *  null when every one. See plan-exams.ts. */
  limit: number | null;
};

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

// ---------------------------------------------------------------------------------------------------
// Moving the sitting on

async function finish(
  sitting: SittingRecord,
  plan: SittingPlan,
  userId: string | null,
  now: Date,
  read: ReadQuestions
) {
  const answers = await gradedAnswers(sitting, plan, MODULE_ORDER, read);
  const route = (key: "rw2" | "m2") =>
    moduleOf(plan, key).kind === "harder" ? "harder" : "easier";
  // the exam is dated when it ended, not when it was found to have ended
  const ended = finishedOn(plan, now);
  const [{ others, last }, notes, norms] = await Promise.all([
    examHistory(sitting, ended),
    userId ? readNotes(userId) : [],
    paceNorms(),
  ]);
  const result = buildResult({
    form: sitting.form,
    answers,
    routes: { reading: route("rw2"), math: route("m2") },
    minutes: Object.fromEntries(
      MODULE_ORDER.map((key) => [key, minutesUsed(moduleOf(plan, key))])
    ) as Record<ModuleKey, number>,
    previousTotal: last?.total ?? null,
    others,
    completedAt: ended,
    now,
    norms,
  });
  const held = heldSkills(answers, notes, last && dayKey(last.at));
  if (held.length) result.held = held;
  // another tab saved its result first: that one stands, and that tab did the rest
  if (!(await completeSitting(sitting.id, result, result.coins))) return null;
  // a tutor's choice of this exam is homework: it ticks itself off here
  await completePicks(userId, sitting.form, ended);
  // an exam can meet a character's challenge, and the next score could undo it
  rememberSoon(sitting.studentId);
  return result;
}

async function again(id: string): Promise<SittingRecord> {
  const fresh = await sittingById(id);
  if (!fresh) throw new ExamError("This exam is not available", "missing");
  return fresh;
}

/**
 * Brings the sitting up to `now`: closes and grades modules that ran out of time, routes Module 2, starts
 * Math after the break and scores a finished exam. Returns the sitting as it now stands, and whether this
 * call finished it.
 */
export async function advance(
  sitting: SittingRecord,
  now: Date,
  userId: string | null,
  /** `timeUp`: handed in by a screen that stayed open until the time ran out. */
  submitted?: { key: ModuleKey; at: Date; latest?: readonly ResponseRow[]; timeUp?: boolean },
  read: ReadQuestions = questionReader()
): Promise<{ sitting: SittingRecord; finishedNow: boolean }> {
  let plan = sitting.plan;
  let changed = false;
  // when the part after one that ran out starts, for a screen that could only hand it in later
  let from: Date | undefined;
  for (let step = 0; step < 12; step++) {
    const stage = stageOf(plan, now);
    if (stage.stage === "module" && submitted && stage.module.key === submitted.key) {
      await gradeModule(sitting, stage.module, read, submitted.latest);
      plan = closeModule(plan, stage.module.key, endTime(stage.module, submitted.at));
      submitted = undefined;
      changed = true;
      continue;
    }
    if (stage.stage === "close") {
      await gradeModule(sitting, stage.module, read);
      from = undefined;
      if (submitted?.timeUp && submitted.key === stage.module.key)
        from = startsAfter(stage.module, now);
      plan = closeModule(plan, stage.module.key, stage.at, from);
      changed = true;
      continue;
    }
    if (stage.stage === "route") {
      const key = stage.module.key as "rw2" | "m2";
      const module1 = key === "rw2" ? "rw1" : "m1";
      const answers = await gradedAnswers(sitting, plan, [module1], read);
      // A plan keeps both Module 2s from its start; only an older plan reads the stored exam.
      const form = plan.module2 ? null : await loadForm(sitting.form);
      if (!plan.module2 && !form) throw new ExamError("This exam is not available", "missing");
      plan = routeModule2(
        plan,
        key,
        chooseRoute(MODULE_INFO[key].section, answers),
        form?.items,
        from
      );
      changed = true;
      continue;
    }
    if (stage.stage === "start-math") {
      plan = startAfterBreak(plan, now);
      changed = true;
      continue;
    }
    break;
  }
  if (changed) {
    const saved = await savePlan(sitting.id, sitting.plan, plan);
    if (!saved) {
      // Another tab moved it on first: go on from what it saved. It may have ended the exam with its
      // result still on the way, and then this call scores it too (the first result saved stands).
      return advance(await again(sitting.id), now, userId, undefined, read);
    }
    plan = { ...plan, rev: sitting.plan.rev + 1 };
  }
  let current: SittingRecord = { ...sitting, plan };
  let finishedNow = false;
  if (stageOf(plan, now).stage === "done" && !sitting.completedAt) {
    const result = await finish(current, plan, userId, now, read);
    if (!result) return { sitting: await again(sitting.id), finishedNow: false };
    current = { ...current, result, coins: result.coins, completedAt: result.completedAt };
    finishedNow = true;
  }
  return { sitting: current, finishedNow };
}

// ---------------------------------------------------------------------------------------------------
// Views

async function moduleView(
  sitting: SittingRecord,
  part: PlannedModule,
  deadline: Date,
  read: ReadQuestions,
  made: boolean
): Promise<ModuleView> {
  const [questions, responses] = await Promise.all([
    read(part.questionIds),
    made ? [] : readResponses(sitting.id),
  ]);
  const info = MODULE_INFO[part.key];
  const saved: ModuleView["saved"] = {};
  for (const r of responses)
    if (r.module === part.key)
      saved[r.question_id] = {
        answer: r.answer,
        flagged: r.flagged,
        seconds: r.seconds,
        changes: r.changes,
        answeredAt: r.answered_at ?? null,
      };
  return {
    key: part.key,
    section: info.section,
    number: info.number,
    title: `Section ${info.section === "reading" ? 1 : 2}, Module ${info.number}: ${SECTION_TITLE[info.section]}`,
    questions: part.questionIds
      .map((id) => questions.get(id))
      .filter((q): q is ExamQuestion => !!q)
      .map((q) => toCatalogStudentQuestion(q.snapshot)),
    saved,
    deadline: deadline.toISOString(),
    seconds: part.seconds,
  };
}

export async function viewOf(
  sitting: SittingRecord,
  now: Date,
  read: ReadQuestions = questionReader(),
  /** The sitting was made by this request: it has no answers to read. */
  made = false
): Promise<SittingView> {
  const base = { sittingId: sitting.id, form: sitting.form, serverNow: now.toISOString() };
  if (sitting.result) {
    // a result missing a section never reaches the ending (ExamEnding reads both sections): the
    // same words as any exam that cannot be loaded, and the page sends the student to Tests
    const result = scoredResult(sitting.result, {
      form: sitting.form,
      at: sitting.completedAt,
      where: "exam-ending",
    });
    if (!result) throw new ExamError("This exam could not be loaded. Reload the page.", "state");
    return { stage: "done", ...base, result, left: await leftToFix(sitting) };
  }
  const stage = stageOf(sitting.plan, now);
  if (stage.stage === "break")
    return { stage: "break", ...base, endsAt: stage.endsAt.toISOString() };
  if (stage.stage === "module")
    return {
      stage: "module",
      ...base,
      module: await moduleView(sitting, stage.module, stage.deadline, read, made),
    };
  throw new ExamError("This exam could not be loaded. Reload the page.", "state");
}

// ---------------------------------------------------------------------------------------------------
// The exam list and the start

export type ExamListItem = {
  form: number;
  /** "upgrade": not started, and beyond the student's plan. */
  status: "done" | "in-progress" | "next" | "later" | "upgrade";
  total: number | null;
  /** The two section scores of a scored exam, for the bars under its total. */
  reading: number | null;
  math: number | null;
  /** Standard or Hard; the placement exam shows neither. */
  level: ExamLevel | null;
  completedAt: string | null;
};

export type ExamList = {
  exams: ExamListItem[];
  next: number | null;
  /** The next exam is one the student's tutor chose for them. */
  picked: boolean;
  /** The week's count: three exams in any 7 days (start-rule.ts). */
  week: WeekView;
  /** Why the next exam cannot be started now; null when it can, or when the test switch opens it. */
  hold: HoldView | null;
  /** The student's time zone, for the time the next exam opens. */
  zone: string;
  opensWith: "open" | "test-switch" | null;
  access: Access;
  /** An exam started and not finished (it keeps its own time). */
  running: number | null;
};

/** An exam left until its time ran out is ended here too, so the list shows its score and never says its
 *  clock is running. One that cannot be ended now stays as it is: its own page tries again. */
async function endLeft(sitting: SittingRecord, now: Date, userId: string | null) {
  if (sitting.completedAt || stillRuns(sitting, now)) return { sitting, finishedNow: false };
  return advance(sitting, now, userId).catch((error: unknown) => {
    console.error("[exams] an exam out of time could not be ended", error);
    return { sitting, finishedNow: false };
  });
}

export async function examList(
  studentId: string,
  access: Access,
  now: Date,
  /** Told of each exam this read found to have ended. */
  onEnded?: (form: number) => void
): Promise<ExamList> {
  const [forms, stored, facts] = await Promise.all([
    formNumbers().then(examOrder),
    sittingsOf(studentId),
    studentFacts(studentId),
  ]);
  // one after another, the oldest first: each is scored against the exams before it
  const sittings: SittingRecord[] = [];
  for (const s of stored.toReversed()) {
    const { sitting, finishedNow } = await endLeft(s, now, facts.userId);
    if (finishedNow) onEnded?.(sitting.form);
    sittings.unshift(sitting);
  }
  const byForm = new Map(sittings.map((s) => [s.form, s]));
  const started = sittings.map((s) => s.form);
  // a tutor's choice comes ahead of the usual order (tutor-pick.ts)
  const pick = tutorPick(await openPicks(facts.userId), forms, started);
  const next = nextExam(forms, started, pick);
  const state = await startState({ form: next, sittings, facts, access, now });
  const running = runningExam(sittings, now);
  const onPlan = examsOnPlan(forms, access.limit);
  return {
    exams: forms.map((form) => {
      const s = byForm.get(form);
      const scored = scoredResult(s?.result, {
        form,
        at: s?.completedAt ?? null,
        where: "exam-list",
      });
      return {
        form,
        status: s
          ? s.completedAt
            ? "done"
            : "in-progress"
          : !onPlan.has(form)
            ? "upgrade"
            : form === next
              ? "next"
              : "later",
        total: scored?.total ?? null,
        reading: scored?.reading.score ?? null,
        math: scored?.math.score ?? null,
        level: examLevel(form),
        completedAt: s?.completedAt ?? null,
      };
    }),
    next,
    picked: pick !== null && next === pick,
    week: weekView(state.week),
    hold: holdView(state.hold, now, state.zone),
    zone: state.zone,
    opensWith: state.opensWith,
    access,
    running: running?.form ?? null,
  };
}

export type StartInfo = {
  form: number;
  level: ExamLevel | null;
  opensWith: "open" | "test-switch";
  /** The week's count before this exam is started. */
  week: WeekView;
  accommodation: number;
  modules: { key: ModuleKey; title: string; questions: number; minutes: number }[];
};

/** What a start is decided from, read together: the exams, the student's sittings and facts, and, when
 *  the caller knows their account's id, their tutor's choice (waited for only once nothing else refuses). */
const startReads = (studentId: string, userId: string | null) =>
  Promise.all([
    formNumbers().then(examOrder),
    sittingsOf(studentId),
    studentFacts(studentId),
    { userId, picks: early(openPicks(userId)) },
  ]);

/** Throws, naming the exam to go back to, while one (not the sitting `except`) still has time left. */
function noneRunning(sittings: readonly SittingRecord[], now: Date, except?: string) {
  const running = runningExam(sittings, now, except);
  if (running) throw new ExamError(runningWords(running.form), "running", running.form);
}

/** Whether a new exam can be started now, and how; throws ExamError when it cannot. */
async function checkStart(
  reads: ReturnType<typeof startReads>,
  form: number,
  access: Access,
  now: Date
) {
  const [forms, sittings, facts, chosen] = await reads;
  if (!forms.includes(form)) throw new ExamError("This exam is not available", "missing");
  if (sittings.some((s) => s.form === form))
    throw new ExamError("This exam was already started", "state");
  // one exam at a time: the student goes back to the one whose clock is going
  noneRunning(sittings, now);
  const started = sittings.map((s) => s.form);
  // the usual order, unless the student's tutor chose another exam (tutor-pick.ts)
  const picks = await (chosen.userId === facts.userId ? chosen.picks : openPicks(facts.userId));
  const next = nextExam(forms, started, tutorPick(picks, forms, started));
  if (form !== next)
    throw new ExamError(
      `Exams go in order. Your next one is ${next === null ? "none" : examName(next, true)}.`,
      "order"
    );
  // the plan limit: Pro opens exams 1 to 20, Free only the placement exam
  if (!examsOnPlan(forms, access.limit).has(form))
    throw new ExamError(examLimitWords(access.planId).say, "limit");
  // three in any 7 days, and never on the day of a class or session (start-rule.ts)
  const state = await startState({ form, sittings, facts, access, now });
  if (state.hold) throw new ExamError(holdWords(state.hold, now, state.zone), state.hold.why);
  return { facts, week: state.week, opensWith: state.opensWith };
}

export async function startInfo(
  studentId: string,
  form: number,
  access: Access,
  now: Date,
  /** The student's account id, when the caller has it. */
  userId: string | null = null
): Promise<StartInfo> {
  const storedRead = early(loadForm(form));
  const reads = startReads(studentId, userId);
  const { facts, week, opensWith } = await checkStart(reads, form, access, now);
  const stored = await storedRead;
  if (!stored) throw new ExamError("This exam is not available", "missing");
  return {
    form,
    level: examLevel(form),
    opensWith,
    week: weekView(week),
    accommodation: facts.accommodation,
    modules: MODULE_ORDER.map((key) => {
      const info = MODULE_INFO[key];
      return {
        key,
        title: `${SECTION_TITLE[info.section]}, Module ${info.number}`,
        questions: info.size,
        minutes: Math.round(info.minutes * facts.accommodation),
      };
    }),
  };
}

export async function startExam(input: {
  studentId: string;
  form: number;
  access: Access;
  timeZone: string | null;
  /** Whose tutor's pick is ticked off, should the exam found running have run out of time. */
  userId?: string | null;
  now: Date;
}): Promise<{ view: SittingView; finishedNow: boolean }> {
  // Start pressed again, or on another device: the exam that is running, on the clock it has
  const runningRead = early(findSitting(input.studentId, input.form));
  // what a new start needs is read beside it
  const reads = early(startReads(input.studentId, input.userId ?? null));
  // The exam as built when this start began; a rebuild in between is caught below.
  const builtRead = early(formBuiltAt(input.form));
  const running = await runningRead;
  const read = questionReader();
  if (running && !running.completedAt) {
    const moved = await advance(running, input.now, input.userId ?? null, undefined, read);
    return { view: await viewOf(moved.sitting, input.now, read), finishedNow: moved.finishedNow };
  }
  // its questions only once that is known, so a rebuild after it never goes unseen
  const storedRead = early(builtRead.then(() => loadForm(input.form)));
  const { facts, opensWith } = await checkStart(reads, input.form, input.access, input.now);
  const builtAt = await builtRead;
  const stored = await storedRead;
  if (!stored || !builtAt) throw new ExamError("This exam is not available", "missing");
  // Every module whole and every question still in the bank: never a short module.
  const modules = (["reading", "math"] as const).flatMap((section) =>
    (["module1", "easier", "harder"] as const).map((kind) => ({
      section,
      ids: stored.items[section][kind].questionIds,
    }))
  );
  if (modules.some((m) => m.ids.length !== MODULE_SHAPE[m.section].size))
    throw new ExamError("This exam is not available", "missing");
  const plan = newPlan({
    form: input.form,
    level: stored.level,
    items: stored.items,
    accommodation: facts.accommodation,
    startedAt: input.now,
  });
  // the first module's questions are read beside the checks, and shown only once the sitting is saved
  early(read(plan.modules[0].questionIds));
  if ((await unservableIds(modules.flatMap((m) => m.ids))).length)
    throw new ExamError("This exam is not available", "missing");
  const rebuilt = async () => (await formBuiltAt(input.form)) !== builtAt;
  if (await rebuilt()) throw new ExamError("This exam could not be started", "state");
  const zone = facts.timeZone ?? validTimeZone(input.timeZone) ?? FALLBACK_TIME_ZONE;
  const made = await insertSitting({
    studentId: input.studentId,
    form: input.form,
    timeZone: zone,
    testSwitch: opensWith === "test-switch",
    plan,
  }).catch(async (error: unknown) => {
    // Start pressed in two tabs at once: the other one made it, so this one goes to that exam
    const twin = await findSitting(input.studentId, input.form);
    if (!twin || twin.completedAt) throw error;
    return { twin };
  });
  if ("twin" in made) return { view: await viewOf(made.twin, input.now, read), finishedNow: false };
  // A rebuild that committed between the read above and this start: the sitting would run on the old
  // questions, so it is taken back (it then counts for nothing) and the student starts again.
  const [stale, all] = await Promise.all([rebuilt(), sittingsOf(input.studentId)]);
  try {
    if (stale) throw new ExamError("This exam could not be started", "state");
    // Another exam started in another tab at the same moment: each looks after its own is saved, so
    // two clocks never run (at worst neither starts, and the student presses Start again)
    noneRunning(all, input.now, made.id);
  } catch (error) {
    await deleteSitting(made.id);
    throw error;
  }
  return { view: await viewOf(made, input.now, read, true), finishedNow: false };
}

// ---------------------------------------------------------------------------------------------------
// During the exam

async function owned(studentId: string, sittingId: string): Promise<SittingRecord> {
  const sitting = await sittingById(sittingId);
  if (!sitting || sitting.studentId !== studentId)
    throw new ExamError("This exam is not available", "missing");
  return sitting;
}

export async function sittingState(
  studentId: string,
  form: number,
  userId: string | null,
  now: Date
) {
  const sitting = await findSitting(studentId, form);
  if (!sitting) return null;
  const read = questionReader();
  const moved = await advance(sitting, now, userId, undefined, read);
  return { view: await viewOf(moved.sitting, now, read), finishedNow: moved.finishedNow };
}

/** Saves answers for the module that is running; refused once its time (and grace) is over. */
export async function saveAnswers(input: {
  studentId: string;
  sittingId: string;
  module: ModuleKey;
  answers: readonly ExamAnswerInput[];
  now: Date;
}): Promise<{ saved: number }> {
  const sitting = await owned(input.studentId, input.sittingId);
  const part = moduleOf(sitting.plan, input.module);
  if (!acceptsAnswers(part, input.now)) {
    await keepLate(sitting, part, input.answers, input.now);
    throw new ExamError("Time is up for this part.", "late");
  }
  // checked again in the write's own statement: a stalled save landing after grading changes nothing
  const rows = rowsFor(part, input.answers, input.now);
  const out = await saveOpen(sitting, part, rows, input.now);
  if (out.state === "missing") throw new ExamError("This exam is not available", "missing");
  if (out.state === "late") throw new ExamError("Time is up for this part.", "late");
  // graded rows in a module still open (a submit failed halfway): not saved, so the screen keeps
  // these answers and sends them again, and with its submit, which grades them (gradeModule)
  if (out.saved < rows.length) throw new Error("Exam answers not saved: the module is graded");
  return { saved: out.saved };
}

/** Saves the last answers, ends the module now, grades it and moves on. `timeUp`: the screen's clock
 *  ran out, not the student's choice; a module that still has time then stays open. */
export async function submitModule(input: {
  studentId: string;
  userId: string | null;
  sittingId: string;
  module: ModuleKey;
  answers: readonly ExamAnswerInput[];
  timeUp?: boolean;
  now: Date;
}) {
  const sitting = await owned(input.studentId, input.sittingId);
  const part = moduleOf(sitting.plan, input.module);
  // the questions it is graded by are read while its answers are saved: this module's, or every one's
  // when the exam ends with it
  const read = questionReader();
  const last = input.module === "m2";
  early(read(last ? sitting.plan.modules.flatMap((m) => m.questionIds) : part.questionIds));
  const inTime = acceptsAnswers(part, input.now);
  const latest = inTime ? rowsFor(part, input.answers, input.now) : [];
  // the connection was gone as the time ran out: what was answered before that counts
  if (!inTime) await keepLate(sitting, part, input.answers, input.now, read);
  if (latest.length) await saveOpen(sitting, part, latest, input.now);
  // read again: if another tab closed this module meanwhile, advance does not grade it again, so
  // that grading stands and nothing is laid over it
  const fresh = (await sittingById(sitting.id)) ?? sitting;
  const submitted = { key: input.module, at: input.now, latest, timeUp: input.timeUp };
  const open = input.timeUp && hasTimeLeft(part, input.now);
  const moved = await advance(fresh, input.now, input.userId, open ? undefined : submitted, read);
  return { view: await viewOf(moved.sitting, input.now, read), finishedNow: moved.finishedNow };
}

/** Ends the break early: Math starts now. */
export async function endBreak(input: {
  studentId: string;
  userId: string | null;
  sittingId: string;
  now: Date;
}) {
  const sitting = await owned(input.studentId, input.sittingId);
  const plan = startAfterBreak(sitting.plan, input.now);
  if (plan.modules[2].startedAt !== sitting.plan.modules[2].startedAt)
    await savePlan(sitting.id, sitting.plan, plan);
  const fresh = (await sittingById(sitting.id))!;
  const moved = await advance(fresh, input.now, input.userId);
  return { view: await viewOf(moved.sitting, input.now), finishedNow: moved.finishedNow };
}

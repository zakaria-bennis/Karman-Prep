/*
 * Everything the student portal shows about the signed-in student, read in one go on the server.
 * The sources are the ones the old portal read (src/lib/student/), so nothing new is stored.
 */
import "server-only";
import { after } from "next/server";
import { placementPending, seatFacts } from "./placement-pending";
import { PLAN_END_SEEN, planFacts } from "./plan-word";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SkillLevel } from "@/components/portal/skill-levels";
import type { StudentAccount, StudentContext } from "@/lib/student/context";
import { showsCalendar } from "@/lib/student/plan-gate";
import { loadCalendar } from "@/components/student-portal/calendar/load";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { DAILY_TENS_MOST, daysOfDailyTens, doneToday } from "@/lib/student/daily-ten";
import {
  LEVEL_RUN_KINDS,
  levelsBySubSkill,
  loadStoredLevels,
  practiceAnswersOf,
  runAnswersOf,
  type SkillAnswer,
} from "@/lib/student/skill-levels-server";
import { subSkillQuestionCount } from "@/lib/subskills/map";
import { createAdminClient } from "@/lib/supabase/server";
import { keptFor } from "@/lib/cache/kept";
import { requestPlanSource } from "@/lib/plans/request-source";
import { studentSettings } from "./student-settings";
import { quizAccessFor } from "@/lib/assembler/plan-gate";
import { CHALLENGE_SUBJECTS, getClaimState, getUsage } from "@/lib/plans";
import { SECTIONS, SKILLS } from "@/app/dashboard/student/_portal/skills72";
import { safeTimeZone } from "@/lib/daily-ten/day";
import { begunOf, type OpenRunRow } from "./begun";
import type { PortalData, Unread } from "./data";
import { portalPlanOf } from "./plan";
import { loadEntry } from "@/lib/score-reports/entry";
import { daysOfExams, loadProGuarantee } from "@/lib/pro-guarantee/store";
import { examTakenAt, keptDaysOf } from "@/lib/student/kept-days";
import { besideClass, hasStudyPlan, ownDone, planAnswers, withSetWork } from "./own-plan";
import { ENDING_SEEN, endingToSay } from "@/lib/school/ending";
import { FREE_DAY_SHOWN, dayKey, freeDayOf } from "@/lib/student/streak";
import { ownSessionsOfStudent } from "@/lib/tutor-portal/own-sessions";
import { examOpensAt } from "./exam-hold";
import { givenBy } from "./given-work";
import { lastReinforce } from "./last-reinforce";
import { homeworkOf, homeworkReads, sessionsOf, withPlacementDue, workshopOf } from "./homework";
import type { QuizRow } from "@/lib/study-plan/answers";
import { loadStudyPlan } from "@/lib/study-plan/store";
import { lessonProgressOf } from "@/lib/lessons/progress";
import { planExams } from "@/lib/study-plan/student";
import { withBegun } from "@/lib/study-plan/work";
import { readSittings, type DrawSittings } from "./mistakes";
import { sittingsLater } from "./sittings-later";
import { countsOf } from "./challenge-counts";
import { loadRewards } from "./rewards";
import { owesCoins, payUnpaidRunCoins } from "@/lib/play/server/unpaid-coins";
import { generatedAdminView, type GeneratedAdminView } from "@/lib/generator/admin";
import { orNone, quiet, rows as rowsOf, unreadOf } from "./safe-reads";
import { finishedRuns, startStudentRows, type StudentRows } from "./student-rows";
import { loadSchedule } from "./schedule";
import { levelCheckScores, scoredExams } from "./predicted";
import { between, buildStudent } from "./progress";
import {
  challengeCounted,
  challengeDays,
  examAnswersCounted,
  quizAnswersCounted,
} from "./progress-counted";
import { bridgedLevel, bridgedQuestions } from "./skill-bridge";
import { readStored72Read } from "@/lib/play/server/levels72";
import { atRisk72, level72, tried72 } from "@/lib/skills/level72";
import { ownLevels } from "@/lib/skills/own-levels";
import { TOP_LEVEL } from "@/lib/play/mastery";
import { SKILLS72 } from "@/lib/skills/ids72";
import { libraryQuestionCount, loadSkill72Reach } from "@/lib/bank/skills72-read";
import { reachableCounts } from "@/lib/bank/skills72";
import { servedMaxDifficulty, usesPracticeSet } from "@/lib/plans/access";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { upcomingSatDates } from "@/lib/dates/upcoming-sat-dates";

const NAMES = SECTIONS.flatMap((s) => SKILLS[s].flatMap((d) => d.skills.map((k) => k.name)));

/** Each skill by its name, to its id (saved levels are kept by id). */
const ID_OF = new Map(SKILLS72.map((s) => [s.name, s.id]));

/** Platinum skills on a past day, from the answers up to then (no saved level says when it was
 *  reached); today's count is read from the levels shown (`proficientNow`). */
const proficientOf = (levels: ReadonlyMap<string, SkillLevel>) =>
  SKILLS72.filter((s) => bridgedLevel(s.id, levels) === TOP_LEVEL).length;

/** How long the page waits for a run's unpaid coins to be banked before it reads the balance. */
export const PAY_WAIT_MS = 1500;
/** How long the page waits for an exam left until its time ran out to be scored. */
export const END_EXAM_WAIT_MS = 6000;
/** How long the page waits for an admin's question counts (the Library's admin view). */
export const ADMIN_COUNTS_WAIT_MS = 2500;

/** A step the page waits on for at most `ms`, then goes on with `late`. The step itself runs on behind
 *  the page and is never cut short (after(): the Worker keeps the request open until it ends).
 *  Never throws for the step: a failure counts as `late`. (Portal load, 2026-12-05: an admin's
 *  question counts, timing out in the database, held the founder's portal for over 40 seconds.) */
export function within<T>(step: Promise<T>, ms: number, late: T): Promise<T> {
  const settled = step.catch(() => late);
  try {
    after(() => settled.then(() => undefined));
  } catch {
    // not inside a request (a script or a test): the step simply runs on
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeUp = new Promise<T>((done) => {
    timer = setTimeout(() => done(late), ms);
  });
  return Promise.race([settled, timeUp]).finally(() => clearTimeout(timer));
}

/** The admin's portal view (null for everyone else), its counts waited on for at most
 *  ADMIN_COUNTS_WAIT_MS. The admin check itself is always waited for: it is what tells an admin
 *  from a student. Never throws. */
export function adminView(): Promise<GeneratedAdminView | null> {
  return generatedAdminView((counts) => within(counts, ADMIN_COUNTS_WAIT_MS, null)).catch(
    () => null
  );
}

/**
 * The portal's reads that need the student's plan but nothing more of the context: they start the
 * moment the account row and plan are in, not after the teachers and open homework are counted
 * (portal load, 2026-12-04: a wait of one more round trip).
 */
function startAccountReads(
  db: SupabaseClient,
  clerkId: string,
  account: StudentAccount,
  rows: StudentRows,
  nowMs: number
) {
  // only a plan with limits (Free) needs its usage counted
  const limited = account.plan.entitlements.questionLimit !== null;
  const planId = account.plan.id;
  return {
    userId: account.userId,
    planId,
    limited,
    usage: limited ? getUsage(clerkId, account.plan.freeFrom).catch(() => undefined) : undefined,
    calendar: showsCalendar(account.plan)
      ? loadCalendar({ clerkId, ...account }, nowMs).catch(() => null)
      : null,
    planAnswers: hasStudyPlan(planId) ? planAnswers(db, clerkId, rows, nowMs) : undefined,
    // only a student whose own plan is Pro can be covered; the read never fails the portal
    proGuarantee: ["pro", "free", "practice"].includes(planId)
      ? loadProGuarantee(clerkId, new Date(nowMs), {
          // a read that fails is told (workUnread), never counted as none
          daily: quiet(dailyDays(rows)),
          exams: quiet(rows.exams.then(daysOfExams)),
        }).catch(() => null)
      : null,
  };
}

type AccountReads = ReturnType<typeof startAccountReads>;

/** The days with a finished Daily 10, newest first. */
const dailyDays = (rows: StudentRows): Promise<string[]> =>
  rows.runs.then((runs) =>
    daysOfDailyTens(
      finishedRuns(runs)
        .filter((r) => r.kind === "daily-ten")
        .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))
        .slice(0, DAILY_TENS_MOST)
    )
  );

/** The days that count for the streak, the same ones the Daily 10 is paid for (kept-days.ts); null when
 *  any of them could not be read. */
async function keptDays(rows: StudentRows): Promise<string[] | null> {
  try {
    const [runs, challenges, exams, practice, account, saved] = await Promise.all([
      rows.runs,
      rows.challenges,
      rows.exams,
      rows.practice,
      rows.account,
      rows.saves,
    ]);
    return keptDaysOf({
      runs: finishedRuns(runs),
      challenges,
      times: [
        ...exams.map(examTakenAt),
        ...practice.map((s) => s.completed_at),
        ...account.lesson_progress.map((l) => l.done_at),
      ],
      plan: account.study_plan_days,
      saved,
      zone: safeTimeZone(account.time_zone),
    });
  } catch (error) {
    console.error("[streak] kept days not read", error instanceof Error ? error.message : error);
    return null;
  }
}

/** The SAT dates from today on, the same for every student. */
const satDatesFrom = (db: SupabaseClient, today: string) =>
  keptFor(10 * 60_000, `sat-dates:${today}`, async () => {
    const { data, error } = await db
      .from("sat_dates")
      .select("test_date")
      .gte("test_date", today)
      .order("test_date");
    if (error) throw error;
    return (data ?? []) as { test_date: string }[];
  }).catch(() => []);

/**
 * The portal's reads that need only the student's Clerk id. The page starts them the moment it knows
 * who is signed in, while the student's account and plan are still being read (speed pass,
 * 2026-12-03: the portal used to read in five waves, one after another).
 */
export function startPortalReads(
  clerkId: string,
  nowMs: number = Date.now(),
  /** The student's own portal: a run's coins kept unpaid are banked first. Never from a parent's
   *  or a summary's view, so a view writes nothing. */
  own = false
) {
  const db = createAdminClient() as unknown as SupabaseClient;
  const today = dayKey(nowMs);
  // each table once, shared by everything below (student-rows.ts)
  const rows = startStudentRows(
    db,
    clerkId,
    nowMs,
    own
      ? (left) =>
          within(
            // loaded only when there is one: the exam's grading is large
            import("@/lib/exams/end-left").then((m) =>
              m.endLeftExams(clerkId, left, new Date(nowMs))
            ),
            END_EXAM_WAIT_MS,
            false
          )
      : undefined
  );
  let byAccount: AccountReads | undefined;
  const ownZone = rows.account.catch(() => null).then((a) => safeTimeZone(a?.time_zone));
  let past: Promise<DrawSittings> | undefined;
  // Progress and the Schedule, when a read failed: the page says it didn't load, never "0 of 2 taken"
  const unread = new Set<Unread>();
  const lost = () => unread.add("progress");
  const listed = <T>(read: Promise<T[]>, what: string) => orNone(read, [], what, lost);
  const rewardSources = {
    exams: rows.exams,
    runs: rows.runs,
    challenges: rows.challenges,
    saves: rows.saves,
  };
  return {
    clerkId,
    nowMs,
    own,
    unread,
    rows,
    /** Starts the reads that need the account id and plan (loadStudentContext's onAccount). */
    onAccount: (account: StudentAccount) => {
      byAccount = startAccountReads(db, clerkId, account, rows, nowMs);
    },
    accountReads: () => byAccount,
    // the portal still opens without the answers, with levels at Not started (data audit review,
    // 2026-12-04)
    answers: listed(rows.practice.then(practiceAnswersOf), "practice answers"),
    runAnswers: listed(
      rows.runAnswers.then((all) => runAnswersOf(all.filter(movesLevels))),
      "run answers"
    ),
    // time trials, the level check and the older full tests: questions and time on Progress, no level
    otherRunAnswers: listed(
      rows.runAnswers.then((all) => quizAnswersCounted(all.filter((r) => !movesLevels(r)))),
      "time trial answers"
    ),
    stored: quiet(loadStoredLevels(clerkId, nowMs)),
    // the skills' levels the skill set and Daily 10 rules saved (src/lib/play/mastery.ts)
    saved72: quiet(
      readStored72Read(clerkId).then((saved) => {
        // worked out from answers alone, a level can read higher than the one kept: nothing is unlocked on it
        if (!saved) lost();
        return saved;
      })
    ),
    // Today only marks the Daily 10 done or not: none when they could not be read (`runs` tells it)
    daily: dailyDays(rows).catch(() => []),
    runs: listed(rows.runs.then(finishedRuns), "quizzes"),
    challenges: listed(rows.challenges, "challenge answers"),
    practice: rows.practice.catch(() => []),
    trials: listed(rows.trials, "time trials"),
    // each finished exam is a scored one for the prediction
    exams: listed(rows.exams, "exams"),
    // every answered question of the student's finished exams: they count as questions, time and
    // pacing on Progress (src/lib/portal/progress-counted.ts), never toward a skill
    examAnswers: listed(rows.examAnswers, "exam answers"),
    // what was started and not finished, newest first, with the answers so far (begun.ts)
    open: rowsOf<OpenRunRow>(
      db
        .from("quiz_runs")
        .select(
          "kind, scope, size:form->adaptive->size, mode:form->play->>mode, practiceSet:form->play->practiceSet, grading:form->>grading, sections:form->sections, quiz_run_responses(question_id), quiz_run_picks(question_id, answer)"
        )
        .eq("student_id", clerkId)
        .in("kind", ["daily-ten", "practice-set", "domain-quiz", "diagnostic"])
        .is("completed_at", null)
        .order("started_at", { ascending: false })
        .limit(40)
    ),
    // every skill's questions by level and set; filtered by the student's plan once it is known
    reach: quiet(loadSkill72Reach(db)),
    kept: keptDays(rows).then((days) => {
      if (!days) lost();
      return days;
    }),
    satDates: satDatesFrom(db, today),
    /** The past sittings: started when they are first asked for, since they are the largest read by far
     *  and the first screen draws without them. `light`: without the questions' words (mistakes.ts). */
    sittings: (light = false) => (past ??= quiet(readSittings(db, clerkId, undefined, { light }))),
    // the student's own load: a run's coins kept unpaid (its multiplier unread when it finished) are
    // banked first, so the balance read after holds them (play/server/unpaid-coins.ts); never waited
    // on longer than PAY_WAIT_MS: slower, they finish behind the page and show on the next
    rewards: quiet(
      (async () => {
        const read = loadRewards(db, clerkId, nowMs, rewardSources, ownZone);
        read.catch(() => undefined);
        // nothing owed, as on nearly every load: the balance is already being read
        if (
          !own ||
          !(await rows.runs.then(
            (runs) => owesCoins(runs, nowMs),
            () => true
          ))
        )
          return read;
        await within(payUnpaidRunCoins(clerkId), PAY_WAIT_MS, 0);
        return loadRewards(db, clerkId, nowMs, rewardSources, ownZone);
      })()
    ),
    // admins only (users.role): original and generated counts per skill for the Library; slower
    // than ADMIN_COUNTS_WAIT_MS, the Library shows its usual counts and the read fills the cache
    // whose counts are null then: the viewer is still an admin (no Generated mark hidden, no student
    // saves tried), and the Library shows its single count
    generatedAdmin: adminView(),
  };
}

const LEVELS_FROM = new Set<string>(LEVEL_RUN_KINDS);
const movesLevels = ({ quiz_runs: run }: QuizRow) =>
  LEVELS_FROM.has((Array.isArray(run) ? run[0] : run)?.kind ?? "");

export type PortalReads = ReturnType<typeof startPortalReads>;

export async function loadPortalData(
  ctx: StudentContext,
  /** Reads already started for this student (the page starts them early); started here if not. */
  started?: PortalReads,
  /** The past sittings, by far the largest read: in `student`, waited for; or the same without the
   *  questions' words (`light`); or `later`, not waited for and following as `sittingsLater` (data.ts),
   *  which only the student's own portal page asks for; or not read at all, for the emails, which name no
   *  past question. */
  { sittings: want = "now" }: { sittings?: "now" | "light" | "later" | "none" } = {}
): Promise<PortalData> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const early =
    started && started.clerkId === ctx.clerkId ? started : startPortalReads(ctx.clerkId);
  const nowMs = early.nowMs;
  const today = dayKey(nowMs);
  const plan = portalPlanOf(ctx.plan.id);
  const limited = ctx.plan.entitlements.questionLimit !== null;

  const { rows } = early;
  // what needs the plan: started as it came in, or now; taken only if it was started for this same
  // account and plan
  const held = early.accountReads();
  const byAccount =
    held && held.userId === ctx.userId && held.planId === ctx.plan.id && held.limited === limited
      ? held
      : startAccountReads(db, ctx.clerkId, { userId: ctx.userId, plan: ctx.plan }, rows, nowMs);
  const settingsRead = studentSettings(ctx.clerkId);
  if (want === "now" || want === "light") early.sittings(want === "light");
  // what needs more of the context starts now, alongside the reads above
  // a placed student whose plan has no live sessions: their class's sessions only
  const ofClass = () => loadCalendar(ctx, nowMs).catch(() => null);
  const calendarRead = Promise.resolve(
    ctx.showCalendar ? byAccount.calendar : ctx.placedInClass ? ofClass() : null
  );
  // what a teacher or tutor set; a Practice-menu student without one may still have it (below)
  const taughtWork =
    plan !== "practice" || ctx.hasTutor
      ? homeworkReads(db, ctx, nowMs).then(async (read) =>
          // ending an exam ticks off the tutor's choice of it
          (await rows.examsEnded) ? homeworkReads(db, ctx, nowMs) : read
        )
      : null;
  // the sessions an outside tutor set with them; a Cohort or Private student's are on the calendar
  const ownSessionsRead =
    plan === "practice"
      ? rows.account
          .then((account) => ownSessionsOfStudent(ctx.userId, account.tutor_own_sessions))
          .catch(() => [])
      : Promise.resolve([]);
  const scheduleRead =
    plan === "private"
      ? orNone(
          calendarRead.then((calendar) => loadSchedule(db, ctx, calendar, nowMs)),
          null,
          "the schedule",
          () => early.unread.add("schedule")
        )
      : null;
  // a taught plan's way in: the score report, or the placement exam. Once the Cohort or Private plan
  // has ended, the report that claims the guarantee still goes in while the claim window is open
  // (plans/claim-window.ts; GUARANTEE.claimDays), so the upload stays.
  const entryOf = (taught: "cohort" | "private") =>
    loadEntry(
      db,
      { clerkId: ctx.clerkId, firstName: ctx.firstName },
      taught,
      challengeDayKey(new Date(nowMs))
    );
  // never fails the page: without the read, the upload and the folder are simply not shown. Read off
  // the Cohort only (a Private student may have bought the Cohort before, for the Scholarship folder).
  const claimRead =
    plan !== "cohort"
      ? quiet(getClaimState(ctx.clerkId, requestPlanSource(), new Date(nowMs)).catch(() => null))
      : null;
  // a Cohort seat that has not opened yet takes its starting score already, as an open one does
  const entryPlan = plan === "practice" && ctx.cohortOpens ? "cohort" : plan;
  const entryRead =
    entryPlan === "practice"
      ? (claimRead?.then((claim) =>
          claim?.plan
            ? entryOf(claim.plan === "cohort" ? "cohort" : "private")
                // after the plan the way in is over: the reports stay listed in Settings, but the
                // starting-score dialog (Entry.tsx useEntryAsk) never opens
                .then((e) => ({ ...e, done: true }))
                .catch(() => null)
            : null
        ) ?? null)
      : quiet(entryOf(entryPlan));

  const [
    answers,
    runAnswers,
    stored,
    daily,
    runs,
    account,
    challenges,
    practice,
    trials,
    examSittings,
    examAnswers,
    reach,
  ] = await Promise.all([
    early.answers,
    early.runAnswers,
    early.stored,
    early.daily,
    early.runs,
    rows.account.catch(() => null),
    early.challenges,
    early.practice,
    early.trials,
    early.exams,
    early.examAnswers,
    early.reach,
  ]);
  const zone = safeTimeZone(account?.time_zone);
  const ownDay = { day: dayKey(nowMs, zone), zone };
  // the questions this student can reach behind each of the skills, from the bank's real tags: never a
  // generated one the gate refuses, and on a core plan only the fixed set at levels 1 to 6
  const practiceSet = usesPracticeSet(ctx.plan);
  const tagged = reach
    ? reachableCounts(reach, {
        practiceSet,
        maxLevel: servedMaxDifficulty(MAX_DIFFICULTY, practiceSet),
      })
    : null;

  const every: SkillAnswer[] = [...answers, ...runAnswers];
  const own = ownLevels(every, stored, nowMs);
  // the one rule the quiz reads (src/lib/skills/level72.ts): a saved level first, else its own answers.
  // This once showed only the bridge, so a level a set earned showed on its ending and not here
  // (data audit, 2026-12-04)
  const levelsRead = await early.saved72.catch(() => null);
  const saved72 = levelsRead ?? new Map();
  // today's plan is already kept: only a day still to be built needs them
  const levelsUnkept = !levelsRead && !account?.study_plan_days.some((d) => d.day === ownDay.day);
  const skills = Object.fromEntries(
    NAMES.map((name) => [
      name,
      {
        level: level72(ID_OF.get(name) ?? "", saved72, own(ID_OF.get(name) ?? "")),
        tried: tried72(ID_OF.get(name) ?? "", saved72, own(ID_OF.get(name) ?? "")),
        atRisk: atRisk72(ID_OF.get(name) ?? "", saved72),
        questions: libraryQuestionCount(tagged, name, () =>
          bridgedQuestions(ID_OF.get(name) ?? "", subSkillQuestionCount)
        ),
      },
    ])
  );

  const examCounted = examAnswersCounted(examAnswers, examSittings);
  const exams = scoredExams({ runs, sittings: examSittings }, examCounted.answered);
  const kept = await early.kept;
  // the ones still open too: what the characters' challenges count is counted as it is answered
  const allRuns = await rows.runs.catch(() => []);
  const student = buildStudent({
    nowMs,
    kept: kept ?? [],
    zone,
    answers: every,
    counted: [
      ...(await early.otherRunAnswers),
      ...examCounted.counted,
      ...challengeCounted(challenges),
    ],
    exams,
    dailyDays: daily,
    challengeDays: challengeDays(challenges, ownDay.zone),
    sets: [
      ...runs
        .filter((r) => r.kind === "practice-set" || r.kind === "domain-quiz")
        .map((r) => r.completed_at),
      ...practice.flatMap((s) => s.completed_at ?? []),
    ],
    bursts: trials.map((t) => t.started_at),
    testDate: ctx.testDate,
    proficientAt: (so, atMs) => proficientOf(levelsBySubSkill(so as readonly SkillAnswer[], atMs)),
    proficientNow: Object.values(skills).filter((s) => s.level === TOP_LEVEL).length,
  });

  const [calendar, ownSessions, usage, satDates, settings] = await Promise.all([
    calendarRead,
    ownSessionsRead,
    byAccount.usage,
    early.satDates,
    settingsRead,
  ]);
  // a Free student whose usage could not be read is shown no counter and nothing locked; the server counts
  const access = quizAccessFor(ctx.plan, limited ? (usage ?? undefined) : undefined);
  // both challenge questions, on every plan
  const challengeDay = challengeDayKey(new Date(nowMs));
  const answeredToday = challenges.filter((c) => c.day === challengeDay).map((c) => c.subject);
  const done = {
    dailyDone: doneToday(daily, ownDay.day),
    challengeDone: new Set(answeredToday).size >= CHALLENGE_SUBJECTS.length,
  };
  const forPlan =
    byAccount.planAnswers ?? (ctx.ownPlan ? planAnswers(db, ctx.clerkId, rows, nowMs) : undefined);
  const [drawSittings, setWork, schedule, rewards, generatedAdmin, entry, proGuarantee] =
    await Promise.all([
      want === "now" || want === "light" ? early.sittings(want === "light") : null,
      // a Practice-menu student with a teacher or tutor (school seat, tutor code) has homework too
      (ctx.ownPlan || (plan === "practice" && !ctx.hasTutor)) &&
      (ownSessions.length === 0 || hasStudyPlan(ctx.plan.id)) &&
      (forPlan || !ctx.taughtUnread)
        ? // a tutor's code has no study plan
          forPlan
          ? loadStudyPlan(
              db,
              {
                userId: ctx.userId,
                clerkId: ctx.clerkId,
                // a teacher may have set their work: then no plan of ours is built and kept. Nor is one built
                // from levels that were not read: the day would keep it
                own: early.own && !ctx.taughtUnread && levelsRead !== null,
                free: ctx.plan.id === "free",
                opened: ctx.cohortOpened,
                satDate: ctx.testDate ? ctx.testDate.slice(0, 10) : null,
                levels: Object.fromEntries(NAMES.map((n) => [n, skills[n].level])),
                // the plan starts from the level check's estimate, which is no exam
                scores: [...exams, ...levelCheckScores(runs, account?.diagnostic_results ?? [])],
                exams: planExams(examSittings),
                prefs: settings?.prefs,
                done,
                beside: ctx.inSchool ? besideClass(taughtWork, nowMs, zone) : undefined,
                freeFrom: ctx.plan.freeFrom,
                zone,
              },
              {
                account: rows.account,
                runs: rows.runs,
                answers: forPlan,
                guarantee: byAccount.proGuarantee,
              },
              nowMs
            ).then((made) =>
              withSetWork(
                made,
                taughtWork,
                done,
                nowMs,
                zone,
                !!ctx.taughtUnread || levelsUnkept,
                calendar
              )
            )
          : null
        : (taughtWork ?? homeworkReads(db, ctx, nowMs)).then((reads) =>
            homeworkOf(reads, calendar, done, student.days, nowMs, zone)
          ),
      scheduleRead,
      early.rewards,
      early.generatedAdmin,
      entryRead,
      byAccount.proGuarantee,
    ]);
  // a class or session that could not be read is missing from the page, which then says so
  const bookedUnread =
    (ctx.placedInClass || (plan !== "practice" && ctx.showCalendar)) &&
    (!calendar || calendar.unread.booked);
  const begun = begunOf(await early.open, ownDay.day);
  // the class's homework took over from the plan: what they did on it stays
  const ownPieces =
    plan === "cohort" && !ctx.ownPlan ? ownDone(account, runs, begun, nowMs, zone) : [];
  const homework = setWork && {
    ...withPlacementDue(
      { ...setWork, work: withBegun([...setWork.work, ...ownPieces], begun) },
      entryPlan === "cohort" ? entry : null,
      ownDay.day
    ),
    failed: bookedUnread || setWork.failed,
    examOpens: await examOpensAt(ctx.clerkId, rows.sittings, nowMs),
    classes: [...setWork.classes, ...sessionsOf(ownSessions, ownDay.day, zone)].sort(
      (a, b) => a.at - b.at
    ),
  };
  const dayOf = (at: string) => student.days - between(dayKey(at, zone), ownDay.day);
  const sittings = drawSittings?.(dayOf, zone);
  // a read that fails is told to the Mistake Log as "didn't load", as `unread` tells it below
  const later =
    want === "later" ? sittingsLater(db, rows, early.sittings(true), dayOf, zone) : undefined;
  const working = NAMES.filter((n) => skills[n].tried && skills[n].level <= 2);
  const workshops = (calendar?.workshops ?? []).map((w) =>
    workshopOf(w, working, calendar?.zoneKnown ? calendar.timeZone : null)
  );

  return {
    viewer: ctx.clerkId,
    plan,
    planId: ctx.plan.id,
    ...seatFacts(ctx, today),
    ...planFacts(ctx, nowMs, settings?.prefs?.[PLAN_END_SEEN]),
    access,
    email: ctx.email,
    satDates: upcomingSatDates(
      satDates.map((d) => d.test_date),
      nowMs
    ),
    prefs: { ...settings?.prefs, remindEmail: settings?.remindEmail ?? true },
    welcomed: Boolean(settings?.welcomed_at),
    // waiting for a class (a Cohort student the founder has not placed) or for a tutor
    placementPending:
      !ctx.taughtUnread &&
      placementPending({
        planId: ctx.plan.id,
        fromTester: ctx.planFromTester,
        placementFailureAt: ctx.placementFailureAt,
        hasTutor: ctx.hasTutor,
      }),
    firstName: ctx.firstName,
    name: [ctx.firstName, ctx.lastName].filter(Boolean).join(" ") || ctx.firstName || "",
    today: { ...done, kept: kept && kept.includes(ownDay.day), own: ownDay, shared: challengeDay },
    testDate: ctx.testDate ? ctx.testDate.slice(0, 10) : null,
    workshops,
    meetings: ctx.meetings,
    inSchool: ctx.inSchool,
    schoolEnding: endingToSay(ctx.schoolEnds ?? null, today, settings?.prefs?.[ENDING_SEEN]),
    skills,
    student: sittings ? { ...student, sittings } : student,
    ...(later ? { sittingsLater: later } : {}),
    homework,
    ...givenBy(ctx, homework),
    ...(ctx.placedInClass ? { inClass: true } : { refundedChat: ctx.refundedChat }),
    streak: student.streak?.current ?? 0,
    bestStreak: student.streak?.longest ?? 0,
    freeDay: kept && !settings?.prefs?.[FREE_DAY_SHOWN] ? freeDayOf(kept, ownDay.day) : null,
    schedule,
    rewards,
    challenges: countsOf(allRuns, runAnswers, rewards.multiplier.held),
    generatedAdmin,
    reinforce: lastReinforce(examSittings),
    entry,
    proGuarantee: proGuarantee?.covered ? proGuarantee : null,
    lessons: lessonProgressOf(account?.lesson_progress ?? []),
    begun,
    // the Scholarship folder: on the Cohort, or bought before (no closing day yet; plans/claim-window.ts)
    heldCohort: plan === "cohort" || Boolean((await claimRead)?.heldCohort),
    ...unreadOf(early.unread, drawSittings?.failed ?? false, rewards.failed, homework?.failed),
  };
}

/*
 * Server only. The portal's activities on the quiz-run machinery (src/lib/assembler/runs.ts): a skill
 * set on one of the skills, endless mode, reviewing mistakes, and what happens when one of them
 * (or a Daily 10) finishes: the skills' levels, the coins, the endless run's best.
 * Grading, saving answers and the answer key stay in runs.ts; nothing here sees a key before an answer.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { loadAdmittedBank, loadAdmittedByIds, type AdmittedBank } from "@/lib/assembler/bank";
import { PlanLimitError, usedQuestionsMessage } from "@/lib/assembler/plan-limit";
import { oneOfEachVariantFamily } from "@/lib/assembler/variant-family";
import { assertNotProOnly, assertQuestionsLeft } from "@/lib/assembler/plan-gate";
import { examName } from "@/lib/exams/placement";
import { loadExamQuestions } from "@/lib/exams/questions";
import { reinforceOfToday } from "@/lib/exams/reinforce";
import type { ExamResult } from "@/lib/exams/result";
import { findSitting } from "@/lib/exams/store";
import { SET_POOL_LIMIT, endlessPool, practiceSetPool } from "@/lib/assembler/set-pool";
import { withBlanks } from "@/lib/assembler/mistake-set-run";
import { idsThatFit } from "@/lib/assembler/plan-room";
import { answeredInRuns, findOpenRun, insertRun, loadResponses } from "@/lib/assembler/run-store";
import type {
  RunForm,
  RunRecord,
  RunResponse,
  RunResult,
  RunView,
} from "@/lib/assembler/run-types";
import { insertOneStart } from "@/lib/assembler/one-start";
import { answersKept, openView } from "@/lib/assembler/run-picks";
import { buildView, lexLess } from "@/lib/assembler/run-view";
import { stableHash } from "@/lib/catalog-practice/picker";
import { targetDifficulty } from "@/lib/daily-ten/select";
import { olderLevel } from "@/lib/portal/skill-bridge";
import { aimed, SET_SIZE } from "@/lib/play/mastery";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { HOMEWORK_MISTAKES, homeworkScope, mistakeSkill } from "../mistake-homework";
import { mixSkills, rankMistakes } from "../mistake-set";
import { NOTHING, HOMEWORK_BACK } from "../nothing-to-review";
import { PART_REVIEW, WHOLE_REVIEW, scopesBefore } from "../scopes-before";
import { SKILLS72, skill72, type Section72 } from "@/lib/skills/ids72";
import { dayZoneOf } from "@/lib/student/own-day";
import type { Level72, PlayScope } from "../types";
import { loadLevels72 } from "./levels72";
import type { Allowed } from "./student-id";
import { pool72, skills72Of, type Pool72 } from "./pool72";
import { ENDLESS_POOL, endlessShare } from "./endless-share";
import { makeMath } from "./generated";
import { completeMistakeHomework, heldByOtherSets, loadMistakeHomework } from "./mistake-homework";
import { missedQuestions, type Missed } from "./missed";

/** Endless: misses that end a run (founder, 2026-11-21: three hearts). */
export const HEARTS = 3;
/** Review: the most mistakes in one review. */
const REVIEW_SIZE = 10;
/** A mistake set reads a few more than it asks: one may have left the plan or the bank. */
const SPARE = 5;
/** Questions read for a skill set: its pool (practiceSetPool) and a few more. */
const SET_READ = SET_POOL_LIMIT + 6;
/** And for a student who has answered most of those. */
const SET_READ_WIDE = 150;

/** What a review reads of a place it needs nothing from. */
const NO_BANK: AdmittedBank = { items: [], snapshots: new Map() };

const db = () => createAdminClient() as unknown as SupabaseClient;
const subjectOf = (section: Section72): "math" | "reading" =>
  section === "Math" ? "math" : "reading";

async function view(run: RunRecord): Promise<RunView> {
  return openView(run, withBlanks(run, await loadResponses(run.id)));
}

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

/** Adds a run's first question (runs.ts withNext) before the run is saved. */
type WithNext = (
  run: RunRecord,
  responses: RunResponse[],
  history: Map<string, string>
) => Promise<RunRecord>;

/** Skills a scope draws from. */
export function skillsOf(scope: PlayScope) {
  if (scope.kind === "skill") return SKILLS72.filter((s) => s.id === scope.skillId);
  if (scope.kind === "domain") return SKILLS72.filter((s) => s.domain === scope.domain);
  return SKILLS72.filter((s) => s.section === scope.section);
}

export function scopeKey(scope: PlayScope): string {
  if (scope.kind === "skill") return `skill:${scope.skillId}`;
  const name = scope.kind === "domain" ? scope.domain : scope.section;
  return `${scope.kind}:${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export function scopeName(scope: PlayScope): string {
  if (scope.kind === "skill") return skill72(scope.skillId)?.name ?? "Skill";
  return scope.kind === "domain" ? scope.domain : scope.section;
}

/** How long a run made ready ahead (the portal guesses what comes next, play/warm.ts) and never answered is
 *  kept: after that it may no longer fit the student's level. */
const UNTOUCHED_MS = 12 * 60 * 60_000;
/** An open run with no answer that should give way to a new one: made too long ago, or (`other`) for
 *  another aim than the one asked for now. */
async function untouched(open: RunRecord, other = false): Promise<boolean> {
  if (!other && Date.now() - Date.parse(open.startedAt) < UNTOUCHED_MS) return false;
  if ((await loadResponses(open.id)).length) return false;
  // one graded at its end keeps its answers apart until it is handed in
  return open.form.grading !== "end" || !(await answersKept(open.id));
}

/**
 * A skill set of 8 on one of the skills, adaptive within the set (up one difficulty after a right
 * answer, down one after a miss). Resumes the open one. The Library skill's level moves when it finishes.
 */
export async function startSkillSet(
  clerkId: string,
  skillId: string,
  withNext: WithNext,
  /** The study plan's step back or push on: two levels of difficulty either way. */
  aim?: "easier" | "harder",
  allowed?: Allowed
): Promise<RunView> {
  const skill = skill72(skillId);
  if (!skill) throw new Error("Practice session is unavailable");
  const scope = `set72:${skill.id}`;
  // the open run, the plan, the levels and the student's answers are read at the same time
  // (speed pass, 2026-12-03); the open run still wins, and the plan's limit is met only after it
  const openRead = early(findOpenRun(clerkId, "practice-set", scopesBefore(scope)));
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadLevels72(clerkId));
  const heard = early(answeredInRuns(clerkId));
  await allowed;
  const open = await openRead;
  if (open && !(await untouched(open, open.form.play?.aim !== aim))) return view(open);
  const access = await accessRead;
  const asked = { answered: heard, student: clerkId };
  const poolOf = (wanted: number) =>
    pool72([skill.id], access.maxDifficulty, access.practiceSet, Math.max(80, wanted), {
      ...asked,
      wanted,
    });
  const [{ levels }, history, near] = await Promise.all([levelsRead, heard, poolOf(SET_READ)]);
  // the read shares its places among the difficulties, answered questions too: when it brought few new
  // ones of a big skill, more are waiting behind them, and a wider read finds them
  const news = (p: Pool72) => p.items.filter((i) => !history.has(i.id)).length;
  const thin = near.items.length >= SET_READ / 2 && news(near) < SET_SIZE;
  const wide = thin ? await poolOf(SET_READ_WIDE).catch(() => near) : near;
  const pool = news(wide) > news(near) ? wide : near;
  const level = levels.get(skill.id) ?? 0;
  const usual = targetDifficulty(olderLevel(level), access.maxDifficulty);
  const { startDifficulty, maxDifficulty } = aimed(usual, access.maxDifficulty, aim);
  // a Math skill short of eight fresh questions is filled up with questions made on demand
  const fresh = news(pool);
  if (fresh < SET_SIZE)
    for (const m of await makeMath(
      skill.id,
      startDifficulty,
      access.practiceSet,
      SET_SIZE - fresh
    )) {
      pool.items.push(m.item);
      pool.snapshots.set(m.item.id, m.snapshot);
    }
  if (!pool.items.length) {
    // a core plan's set may hold nothing in this skill while level 7 does: the Pro lock, not an error
    await assertNotProOnly(
      access,
      async () => (await pool72([skill.id], 7, false, 12)).items.length > 0
    );
    throw new Error("No distinct approved questions are available");
  }
  const frozen = practiceSetPool(pool.items, history, maxDifficulty);
  const size = Math.min(SET_SIZE, frozen.length, access.questionsLeft ?? SET_SIZE);
  const form: RunForm = {
    title: skill.name,
    grading: "instant",
    sections: [
      {
        key: "main",
        title: skill.name,
        subject: subjectOf(skill.section),
        seconds: null,
        questionIds: [],
      },
    ],
    adaptive: {
      size,
      skillId: pool.items[0].skillId,
      startDifficulty,
      maxDifficulty,
    },
    play: {
      mode: "set",
      skillId: skill.id,
      practiceSet: access.practiceSet,
      ...(aim ? { aim } : {}),
    },
  };
  const { run, made } = await insertOneStart(
    {
      studentId: clerkId,
      kind: "practice-set",
      scope,
      form,
      snapshots: frozen.map((id) => pool.snapshots.get(id)!),
      sequence: [],
      items: pool.items,
      ready: (draft) => withNext(draft, [], history),
    },
    `practice-set:${scope}${aim ? `:${aim}` : ""}`,
    { open, answered: history }
  );
  return made ? buildView(run, []) : view(run);
}

/**
 * Endless mode on a skill, a domain (leaning on the weakest skills) or a section (across all its
 * domains). Three misses end it; a question never comes twice in a run. Resumes the open one.
 */
export async function startEndless(
  clerkId: string,
  scope: PlayScope,
  withNext: WithNext,
  allowed?: Allowed
): Promise<RunView> {
  const skills = skillsOf(scope);
  if (!skills.length) throw new Error("Practice session is unavailable");
  const key = `endless:${scopeKey(scope)}`;
  // as a skill set: everything the start needs at once, the open run first
  const openRead = early(findOpenRun(clerkId, "practice-set", scopesBefore(key)));
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadLevels72(clerkId));
  const heard = early(answeredInRuns(clerkId));
  // a run takes about ENDLESS_POOL questions spread over its skills (`share` each, below): the one
  // read (pool72) returns only questions that pass, never-answered first, so it asks for the share
  // and two more; the old reads, when it cannot be used, sample a few times that
  const ids = skills.map((s) => s.id);
  const perSkill = Math.max(24, Math.ceil(ENDLESS_POOL / skills.length) * 3);
  const asked = { answered: heard, student: clerkId, wanted: endlessShare(skills.length) + 2 };
  await allowed;
  const open = await openRead;
  if (open && !(await untouched(open))) return view(open);
  const access = await accessRead;
  const [{ levels }, history, pool] = await Promise.all([
    levelsRead,
    heard,
    pool72(ids, access.maxDifficulty, access.practiceSet, perSkill, asked),
  ]);
  const average = skills.reduce((n, s) => n + (levels.get(s.id) ?? 0), 0) / skills.length;
  const startDifficulty = targetDifficulty(
    olderLevel(Math.floor(average) as Level72),
    access.maxDifficulty
  );
  // a Math skill with no questions of its own left starts on questions made on demand
  if (!pool.items.length) {
    const made = (
      await Promise.all(
        skills.slice(0, 4).map((s) => makeMath(s.id, startDifficulty, access.practiceSet, 2))
      )
    ).flat();
    for (const m of made) {
      pool.items.push(m.item);
      pool.snapshots.set(m.item.id, m.snapshot);
    }
  }
  if (!pool.items.length) throw new Error("No distinct approved questions are available");
  // a domain run leans on the skills the student knows least (Not started 4, Gold and Platinum 1)
  const weights: Record<string, number> = {};
  for (const s of skills)
    weights[s.id] = scope.kind === "domain" ? Math.max(1, 4 - (levels.get(s.id) ?? 0)) : 1;
  // the run's questions: spread over the skills, never-answered first
  const bySkill = new Map<string, typeof pool.items>();
  for (const item of pool.items)
    bySkill.set(item.skill72, [...(bySkill.get(item.skill72) ?? []), item]);
  const share = endlessShare(bySkill.size);
  const frozen = [...bySkill.values()]
    .flatMap((items) => endlessPool(items, history, share))
    .slice(0, 400);
  const files = new Map(pool.items.map((i) => [i.id, i]));
  const skillsOfQuestion: Record<string, { s: string; d: string }> = {};
  for (const id of frozen) {
    const item = files.get(id)!;
    skillsOfQuestion[id] = { s: item.skill72, d: item.domain72 };
  }
  const first = skills[0];
  const title = scopeName(scope);
  const form: RunForm = {
    title,
    grading: "instant",
    sections: [
      { key: "main", title, subject: subjectOf(first.section), seconds: null, questionIds: [] },
    ],
    adaptive: {
      // endless ends on its hearts or when nothing is left, never on a count (Math is made on
      // demand as the run goes, src/lib/play/server/generated.ts)
      size: 400,
      skillId: files.get(frozen[0])!.skillId,
      startDifficulty,
      maxDifficulty: access.maxDifficulty,
    },
    play: {
      mode: "endless",
      scope,
      hearts: HEARTS,
      skills: skillsOfQuestion,
      weights,
      practiceSet: access.practiceSet,
    },
  };
  const { run, made } = await insertOneStart(
    {
      studentId: clerkId,
      kind: "practice-set",
      scope: key,
      form,
      snapshots: frozen.map((id) => pool.snapshots.get(id)!),
      sequence: [],
      items: pool.items,
      ready: (draft) => withNext(draft, [], history),
    },
    `practice-set:${key}`,
    { open, answered: history }
  );
  return made ? buildView(run, []) : view(run);
}

/** Misses so far in a run. */
const misses = (responses: readonly RunResponse[]) => responses.filter((r) => !r.isCorrect).length;

/** True when a portal run is over before its size: endless after its last heart, or when its
 *  questions run out. */
export function playOver(run: RunRecord, responses: readonly RunResponse[]): boolean {
  const play = run.form.play;
  if (play?.mode !== "endless") return false;
  return misses(responses) >= (play.hearts ?? HEARTS) || responses.length >= run.snapshots.length;
}

/**
 * Endless's next question: the skill to draw from (one skill; a domain's weighted to the weakest;
 * a section's in turn across its domains), then the question nearest the difficulty the run has
 * climbed to, never-answered first, never one already asked or of the same family.
 */
export function nextEndless(
  run: RunRecord,
  responses: readonly RunResponse[],
  families: ReadonlyMap<string, string>,
  history: ReadonlyMap<string, string>
): string | null {
  const play = run.form.play;
  const adaptive = run.form.adaptive;
  if (!play || !adaptive) return null;
  const files = play.skills ?? {};
  const served = new Set(run.sequence);
  const usedFamilies = new Set(run.sequence.map((id) => families.get(id)));
  const open = run.snapshots
    .map((s) => s.binding.questionId)
    .filter((id) => !served.has(id) && !usedFamilies.has(families.get(id)));
  if (!open.length) return null;
  let target = adaptive.startDifficulty;
  for (const r of responses) target += r.isCorrect ? 1 : -1;
  target = Math.max(1, Math.min(adaptive.maxDifficulty, target));
  const turn = stableHash(`${run.id}:${run.sequence.length}`);
  let wanted: (id: string) => boolean = () => true;
  if (play.scope?.kind === "domain") {
    // weighted by how weak each skill is, among the skills that still have questions
    const left = [...new Set(open.map((id) => files[id]?.s).filter(Boolean))] as string[];
    const total = left.reduce((n, s) => n + (play.weights?.[s] ?? 1), 0);
    let at = ((turn % 1000) / 1000) * total;
    const pick = left.find((s) => (at -= play.weights?.[s] ?? 1) < 0) ?? left[0];
    wanted = (id) => files[id]?.s === pick;
  } else if (play.scope?.kind === "section") {
    // the domain served least so far, so the run moves across all of them
    const count = new Map<string, number>();
    for (const id of open) count.set(files[id]?.d ?? "", count.get(files[id]?.d ?? "") ?? 0);
    for (const id of run.sequence) {
      const d = files[id]?.d ?? "";
      if (count.has(d)) count.set(d, (count.get(d) ?? 0) + 1);
    }
    const least = Math.min(...count.values());
    const domains = [...count].filter(([, n]) => n === least).map(([d]) => d);
    const pick = domains[turn % domains.length];
    wanted = (id) => (files[id]?.d ?? "") === pick;
  }
  const pool = open.filter(wanted).length ? open.filter(wanted) : open;
  const difficulty = new Map(
    run.snapshots.map((s) => [s.binding.questionId, s.student.difficulty_level])
  );
  let best: { id: string; key: number[] } | null = null;
  for (const id of pool) {
    const key = [
      Math.abs((difficulty.get(id) ?? target) - target),
      history.has(id) ? 1 : 0,
      stableHash(`${run.id}:${id}`),
    ];
    if (!best || lexLess(key, best.key)) best = { id, key };
  }
  return best?.id ?? null;
}

/** When the set of this scope was handed in, if it was: one with no answer in it at all does not count. */
async function handedInAt(clerkId: string, scope: string): Promise<string | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select("completed_at, result")
    .eq("student_id", clerkId)
    .eq("scope", scope)
    .not("completed_at", "is", null)
    .limit(20);
  if (error) throw new Error("Saved run could not be loaded");
  const sets = (data ?? []) as { completed_at: string; result: { answered?: number } | null }[];
  return sets.find((s) => s.result?.answered !== 0)?.completed_at ?? null;
}

/**
 * A review of mistakes: the student's misses on one Library skill (from the skill's page), or the
 * questions picked in the Mistake Log. Up to ten, newest first, graded as they go. `exam`: what they missed
 * in that finished full-length exam, the skill that cost the most points first (founder, 2026-12-24).
 * With none of these it is a mistake set: chosen here (mistake-set.ts), and nothing says correct or missed until all
 * of it is handed in (founder, 2026-12-28). A mistake is put right only then, since its answers are graded only then.
 * `homeworkId`: a mistake set a tutor gave as homework (../mistake-homework.ts), up to twenty, on one skill or a mix.
 */
export async function startReview(
  clerkId: string,
  input: { skillId?: string; questionIds?: string[]; exam?: number; homeworkId?: string },
  allowed?: Allowed
): Promise<RunView> {
  const { exam, homeworkId } = input;
  let skill = input.skillId ? skill72(input.skillId) : undefined;
  const scope = homeworkId
    ? homeworkScope(homeworkId)
    : exam !== undefined
      ? `review:exam:${exam}`
      : skill
        ? `review:${skill.id}`
        : WHOLE_REVIEW;
  // the open run, the misses and the plan are read at the same time (speed pass, 2026-12-03); an
  // open run still wins, and "nothing to review" still comes before the plan's limit
  const mistakeSet = !!homeworkId || (scope === WHOLE_REVIEW && !input.questionIds?.length);
  const size = homeworkId ? HOMEWORK_MISTAKES : REVIEW_SIZE;
  const homeworkRead = early(
    homeworkId ? loadMistakeHomework(clerkId, homeworkId) : Promise.resolve(null)
  );
  // a review of picked mistakes says correct or missed as it goes, so it is never the mistake set to go on with
  const openRead = early(
    findOpenRun(clerkId, "practice-set", scopesBefore(scope), mistakeSet ? "end" : undefined)
  );
  const missedRead = early(missedQuestions(clerkId));
  // unread, the days are Central's: an order to ask in, nothing kept
  const zoneRead = mistakeSet ? dayZoneOf(clerkId).catch(() => undefined) : undefined;
  const accessRead = early(assertQuestionsLeft(clerkId));
  const sittingRead = early(
    exam === undefined ? Promise.resolve(null) : findSitting(clerkId, exam)
  );
  await allowed;
  const open = await openRead;
  // one made ready ahead of its press, before a newer mistake, waits to see whether it still holds them all:
  // "Mistakes to fix" is done by the whole review
  const unbegun = !!open && mistakeSet && (await untouched(open, true));
  const ready = unbegun ? open : null;
  if (open && !unbegun && !input.questionIds?.length) return view(open);
  // homework taken back can be finished once begun, never started
  const homework = await homeworkRead;
  if (homeworkId) {
    if (!homework || homework.status === "cancelled") throw new Error(HOMEWORK_BACK);
    const over = homework.status === "completed" || (await handedInAt(clerkId, scope));
    if (typeof over === "string") await completeMistakeHomework(homeworkId, over);
    if (over) throw new Error(NOTHING);
    skill = mistakeSkill(homework.target_id);
  }
  const missed = await missedRead;
  // the tags came with the misses; only a variant's real question is still looked up
  const filed = await skills72Of(missed, new Map(missed.map((m) => [m.questionId, m.tag])));
  const asked = missed.filter((m) =>
    exam !== undefined
      ? m.exam === exam
      : input.questionIds?.length
        ? input.questionIds.includes(m.questionId)
        : !skill || filed.get(m.questionId)?.id === skill.id
  );
  const skillOf = (m: { questionId: string }) => filed.get(m.questionId)?.id;
  const picked = mistakeSet
    ? rankMistakes(asked, skillOf, new Date(), Math.random, await zoneRead).slice(0, size + SPARE)
    : (exam !== undefined && asked.length
        ? costliestFirst((await sittingRead)?.result, asked, skillOf)
        : asked
      ).slice(0, REVIEW_SIZE);
  if (!picked.length) {
    // every mistake it was about has been fixed since it was set: that is what it asked for
    if (homeworkId) await completeMistakeHomework(homeworkId, new Date().toISOString());
    throw new Error(NOTHING);
  }
  const part = scope === WHOLE_REVIEW && picked.length < Math.min(REVIEW_SIZE, missed.length);
  const keptAs = part ? PART_REVIEW : scope;
  const access = await accessRead;
  // the student's own misses, so not only the fixed set; but level 7 stays Pro's, except a question
  // missed in the daily challenge, which is free on every plan: they have already met it
  // the student's own misses are looked up, never dropped by the load's variant rule; the rule runs
  // among the picks instead, so the set never holds a miss beside a variant of it (variant-family.ts)
  // only the picked questions are read and checked, not their skills' whole pools
  const only = new Map<string, string[]>();
  for (const m of picked)
    if (m.exam === undefined && !m.challenge)
      only.set(m.catalogSkillId, [...(only.get(m.catalogSkillId) ?? []), m.questionId]);
  // an exam's questions are in no practice pool, so they are read as the exam read them, at every level:
  // the student has already sat them
  const met = picked.flatMap((m) => (m.challenge ? [m.questionId] : []));
  const [practice, challenge, sat] = await Promise.all([
    only.size
      ? loadAdmittedBank([...only.keys()], access.maxDifficulty, false, only, { separate: false })
      : NO_BANK,
    met.length ? loadAdmittedByIds(met, MAX_DIFFICULTY, false, { separate: false }) : NO_BANK,
    loadExamQuestions(picked.flatMap((m) => (m.exam === undefined ? [] : [m.questionId]))),
  ]);
  const bank = {
    items: [...practice.items, ...challenge.items, ...[...sat.values()].map((q) => q.engine)],
    snapshots: new Map([
      ...practice.snapshots,
      ...challenge.snapshots,
      ...[...sat].map(([id, q]) => [id, q.snapshot] as const),
    ]),
  };
  const familyOf = new Map(bank.items.map((i) => [i.id, i.family]));
  const askable = oneOfEachVariantFamily(
    picked
      .map((m) => m.questionId)
      .filter((id) => bank.snapshots.has(id))
      .map((id) => ({ questionId: id, id, family: familyOf.get(id) ?? "" }))
  );
  // graded all at once, a set holds no question the plan has no room for (a review stops at the last one)
  const heldElsewhere =
    mistakeSet && access.questionsLeft !== null ? await heldByOtherSets(clerkId, scope) : undefined;
  const room = mistakeSet
    ? await idsThatFit(
        clerkId,
        access,
        askable.map((m) => m.id),
        heldElsewhere
      )
    : null;
  if (askable.length && room?.size === 0)
    throw new PlanLimitError(usedQuestionsMessage(access.questionLimit));
  const found = askable.filter((m) => !room || room.has(m.id)).slice(0, size);
  const ids = (mistakeSet ? mixSkills(found, skillOf) : found).map((m) => m.id);
  // it stays while all it asks is still to put right, it asks as many as one made now would, and the plan still
  // has room for all of it (Free's questions may have gone elsewhere since)
  const left = new Set(missed.map((m) => m.questionId));
  if (
    ready?.sequence.every((id) => left.has(id)) &&
    ready.sequence.length >= ids.length &&
    ((await idsThatFit(clerkId, access, ready.sequence, heldElsewhere))?.size ?? Infinity) >=
      ready.sequence.length
  )
    return buildView(ready, []);
  if (!ids.length) throw new Error(NOTHING);
  const subject = bank.items.find((i) => i.id === ids[0])?.section ?? "reading";
  const title =
    exam !== undefined
      ? examName(exam)
      : (homework?.title ?? skill?.name ?? (mistakeSet ? "Mistake set" : "Mistakes"));
  const skills: Record<string, { s: string; d: string }> = {};
  for (const id of ids) {
    const s = filed.get(id);
    if (s) skills[id] = { s: s.id, d: s.domain };
  }
  const run = await insertRun({
    studentId: clerkId,
    kind: "practice-set",
    runKey: `practice-set:${keptAs}:${crypto.randomUUID()}`,
    scope: keptAs,
    form: {
      title,
      grading: mistakeSet ? "end" : "instant",
      sections: [{ key: "main", title, subject, seconds: null, questionIds: ids }],
      play: { mode: "review", skillId: skill?.id, skills, practiceSet: access.practiceSet },
    },
    snapshots: ids.map((id) => bank.snapshots.get(id)!),
    sequence: ids,
    items: bank.items,
  });
  return buildView(run, []);
}

/** An exam's misses in the order its results list the skills: by the points each skill cost. A question
 *  whose skill the results do not list (an unscored trial question) comes last. */
function costliestFirst(
  result: ExamResult | null | undefined,
  misses: readonly Missed[],
  skillOf: (m: Missed) => string | undefined
): Missed[] {
  const listed = reinforceOfToday(result?.reinforce ?? []);
  const place = new Map(listed.map((s, i) => [s.skillId, i]));
  const of = (m: Missed) => place.get(skillOf(m) ?? "") ?? listed.length;
  return [...misses].sort((a, b) => of(a) - of(b));
}

/** The best endless run before this one, on the same scope. */
export async function bestEndless(clerkId: string, scope: string, runId: string): Promise<number> {
  return (await bestRunOn(clerkId, scope, runId)).run;
}

/** The best endless run on a scope, and when it was set (the start page's card). */
export async function endlessBest(
  clerkId: string,
  scope: PlayScope
): Promise<{ run: number; when: string | null }> {
  return bestRunOn(clerkId, `endless:${scopeKey(scope)}`, "");
}

async function bestRunOn(
  clerkId: string,
  scope: string,
  runId: string
): Promise<{ run: number; when: string | null }> {
  const { data } = await db()
    .from("quiz_runs")
    .select("id, result, completed_at")
    .eq("student_id", clerkId)
    .eq("kind", "practice-set")
    .in("scope", scopesBefore(scope))
    .not("completed_at", "is", null)
    .limit(500)
    .then(
      (r) => r,
      () => ({ data: null })
    );
  let best = { run: 0, when: null as string | null };
  for (const r of (data ?? []) as {
    id: string;
    result: RunResult | null;
    completed_at: string | null;
  }[]) {
    const run = r.result?.play?.endless?.run ?? 0;
    if (r.id !== runId && run > best.run) best = { run, when: r.completed_at };
  }
  return best;
}

/*
 * Server only. The portal's activities on the quiz-run machinery (src/lib/assembler/runs.ts): a skill
 * set on one of the 72 skills, endless mode, reviewing mistakes, and what happens when one of them
 * (or a Daily 10) finishes: the 72 skills' levels, the coins, the endless run's best.
 * Grading, saving answers and the answer key stay in runs.ts; nothing here sees a key before an answer.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { loadAdmittedBank } from "@/lib/assembler/bank";
import { oneOfEachVariantFamily } from "@/lib/assembler/variant-family";
import { assertNotProOnly, assertQuestionsLeft } from "@/lib/assembler/plan-gate";
import { SET_POOL_LIMIT, practiceSetPool } from "@/lib/assembler/set-pool";
import {
  answeredInRuns,
  findOpenRun,
  getOwnedRun,
  insertRun,
  loadResponses,
  updateRun,
  dailyTenDays,
} from "@/lib/assembler/run-store";
import type {
  RunForm,
  RunRecord,
  RunResponse,
  RunResult,
  RunView,
} from "@/lib/assembler/run-types";
import { buildView, lexLess } from "@/lib/assembler/run-view";
import { stableHash } from "@/lib/catalog-practice/picker";
import { targetDifficulty } from "@/lib/daily-ten/select";
import { coinsFor, type CoinActivity } from "@/lib/coins/earn";
import { SKILLS72, skill72, type Section72 } from "@/lib/skills/ids72";
import { streaks } from "@/lib/student/streak";
import { dailyMoves, setAnswersOf, setMove } from "../mastery";
import type { Level72, PlayForm, PlayResult, PlayScope } from "../types";
import { answeredBefore } from "./answered-before";
import { bankCoins, bankRunCoins, coinBalance, currentMultiplierRead, savedDays } from "./coins";
import { loadLevels72, saveLevels72 } from "./levels72";
import { pool72, skills72Of } from "./pool72";
import { ENDLESS_POOL, endlessShare } from "./endless-share";
import { saveReviewOutcomes } from "./reviews";
import { payUnpaidRunCoins, runMultiplier } from "./unpaid-coins";
import { makeMath } from "./generated";
import { sourceInRun } from "@/lib/assembler/variant-source";
import { missedQuestions } from "./missed";
import { utcDayKey } from "@/lib/daily-challenge/selection";

/** A skill set is 8 questions (founder, 2026-11-18). */
export const SET_SIZE = 8;
/** Endless: misses that end a run (founder, 2026-11-21: three hearts). */
export const HEARTS = 3;
/** Review: the most mistakes in one review. */
const REVIEW_SIZE = 10;

const db = () => createAdminClient() as unknown as SupabaseClient;
/** The old engine's five levels for a portal level, to pick a starting difficulty. */
const OLD_LEVEL = [0, 2, 3, 4] as const;
const subjectOf = (section: Section72): "math" | "reading" =>
  section === "Math" ? "math" : "reading";

async function view(run: RunRecord): Promise<RunView> {
  return buildView(run, await loadResponses(run.id));
}

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

/** What `serveNext` is given (runs.ts): the run, its answers, and the student's earlier answers
 *  when the caller has read them. */
type ServeNext = (
  run: RunRecord,
  responses: RunResponse[],
  history?: Map<string, string> | Promise<Map<string, string>>
) => Promise<RunView>;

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

/**
 * A skill set of 8 on one of the 72 skills, adaptive within the set (up one difficulty after a right
 * answer, down one after a miss). Resumes the open one. The 72-skill's level moves when it finishes.
 */
export async function startSkillSet(
  clerkId: string,
  skillId: string,
  serveNext: ServeNext
): Promise<RunView> {
  const skill = skill72(skillId);
  if (!skill) throw new Error("Practice session is unavailable");
  const scope = `set72:${skill.id}`;
  // the open run, the plan, the levels and the student's answers are read at the same time
  // (speed pass, 2026-12-03); the open run still wins, and the plan's limit is met only after it
  const openRead = findOpenRun(clerkId, "practice-set", scope);
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadLevels72(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const open = await openRead;
  if (open) return view(open);
  const access = await accessRead;
  // a set of eight steps through difficulties: the set's pool (practiceSetPool) and a few more
  const asked = { answered: heard, student: clerkId, wanted: SET_POOL_LIMIT + 6 };
  const [{ levels }, history, pool] = await Promise.all([
    levelsRead,
    heard,
    pool72([skill.id], access.maxDifficulty, access.practiceSet, 80, asked),
  ]);
  const level = levels.get(skill.id) ?? 0;
  const startDifficulty = targetDifficulty(OLD_LEVEL[level], access.maxDifficulty);
  // a Math skill short of eight fresh questions is filled up with questions made on demand
  const fresh = pool.items.filter((i) => !history.has(i.id)).length;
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
  const frozen = practiceSetPool(pool.items, history);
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
      maxDifficulty: access.maxDifficulty,
    },
    play: { mode: "set", skillId: skill.id },
  };
  const run = await insertRun({
    studentId: clerkId,
    kind: "practice-set",
    runKey: `practice-set:${scope}:${crypto.randomUUID()}`,
    scope,
    form,
    snapshots: frozen.map((id) => pool.snapshots.get(id)!),
    sequence: [],
    items: pool.items,
  });
  return serveNext(run, [], history);
}

/**
 * Endless mode on a skill, a domain (leaning on the weakest skills) or a section (across all its
 * domains). Three misses end it; a question never comes twice in a run. Resumes the open one.
 */
export async function startEndless(
  clerkId: string,
  scope: PlayScope,
  serveNext: ServeNext
): Promise<RunView> {
  const skills = skillsOf(scope);
  if (!skills.length) throw new Error("Practice session is unavailable");
  const key = `endless:${scopeKey(scope)}`;
  // as a skill set: everything the start needs at once, the open run first
  const openRead = findOpenRun(clerkId, "practice-set", key);
  const accessRead = early(assertQuestionsLeft(clerkId));
  const levelsRead = early(loadLevels72(clerkId));
  const heard = early(answeredInRuns(clerkId));
  // a run takes about ENDLESS_POOL questions spread over its skills (`share` each, below): the one
  // read (pool72) returns only questions that pass, never-answered first, so it asks for the share
  // and two more; the old reads, when it cannot be used, sample a few times that
  const ids = skills.map((s) => s.id);
  const perSkill = Math.max(24, Math.ceil(ENDLESS_POOL / skills.length) * 3);
  const asked = { answered: heard, student: clerkId, wanted: endlessShare(skills.length) + 2 };
  const open = await openRead;
  if (open) return view(open);
  const access = await accessRead;
  const [{ levels }, history, pool] = await Promise.all([
    levelsRead,
    heard,
    pool72(ids, access.maxDifficulty, access.practiceSet, perSkill, asked),
  ]);
  const average = skills.reduce((n, s) => n + (levels.get(s.id) ?? 0), 0) / skills.length;
  const startDifficulty = targetDifficulty(OLD_LEVEL[Math.floor(average)], access.maxDifficulty);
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
  // a domain run leans on the skills the student knows least (Not started 4 to Proficient 1)
  const weights: Record<string, number> = {};
  for (const s of skills) weights[s.id] = scope.kind === "domain" ? 4 - (levels.get(s.id) ?? 0) : 1;
  // the run's questions: spread over the skills, never-answered first
  const bySkill = new Map<string, typeof pool.items>();
  for (const item of pool.items)
    bySkill.set(item.skill72, [...(bySkill.get(item.skill72) ?? []), item]);
  const share = endlessShare(bySkill.size);
  const frozen = [...bySkill.values()]
    .flatMap((items) => practiceSetPool(items, history, share))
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
  const run = await insertRun({
    studentId: clerkId,
    kind: "practice-set",
    runKey: `practice-set:${key}:${crypto.randomUUID()}`,
    scope: key,
    form,
    snapshots: frozen.map((id) => pool.snapshots.get(id)!),
    sequence: [],
    items: pool.items,
  });
  return serveNext(run, [], history);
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

/**
 * A review of mistakes: the student's misses on one 72-skill (from the skill's page), or the
 * questions picked in the Mistake Log. Up to ten, newest first, graded as they go.
 */
export async function startReview(
  clerkId: string,
  input: { skillId?: string; questionIds?: string[] }
): Promise<RunView> {
  const skill = input.skillId ? skill72(input.skillId) : undefined;
  const scope = `review:${skill?.id ?? "log"}`;
  // the open run, the misses and the plan are read at the same time (speed pass, 2026-12-03); an
  // open run still wins, and "nothing to review" still comes before the plan's limit
  const openRead = findOpenRun(clerkId, "practice-set", scope);
  const missedRead = early(missedQuestions(clerkId));
  const accessRead = early(assertQuestionsLeft(clerkId));
  const open = await openRead;
  if (open && !input.questionIds?.length) return view(open);
  const missed = await missedRead;
  const filed = await skills72Of(missed);
  const picked = missed
    .filter((m) =>
      input.questionIds?.length
        ? input.questionIds.includes(m.questionId)
        : !skill || filed.get(m.questionId)?.id === skill.id
    )
    .slice(0, REVIEW_SIZE);
  if (!picked.length) throw new Error("Nothing to review");
  const access = await accessRead;
  // the student's own misses, so not only the Practice set; but level 7 stays Pro's (a Practice
  // student may have missed one in the daily challenge, which is free on every plan)
  // the student's own misses are looked up, never dropped by the load's variant rule; the rule runs
  // among the picks instead, so the set never holds a miss beside a variant of it (variant-family.ts)
  // only the picked questions are read and checked, not their skills' whole pools
  const only = new Map<string, string[]>();
  for (const m of picked)
    only.set(m.catalogSkillId, [...(only.get(m.catalogSkillId) ?? []), m.questionId]);
  const bank = await loadAdmittedBank([...only.keys()], access.maxDifficulty, false, only, {
    separate: false,
  });
  const familyOf = new Map(bank.items.map((i) => [i.id, i.family]));
  const ids = oneOfEachVariantFamily(
    picked
      .map((m) => m.questionId)
      .filter((id) => bank.snapshots.has(id))
      .map((id) => ({ id, family: familyOf.get(id) ?? "" }))
  ).map((m) => m.id);
  if (!ids.length) throw new Error("Nothing to review");
  const subject = bank.items.find((i) => i.id === ids[0])?.section ?? "reading";
  const title = skill?.name ?? "Mistakes";
  const skills: Record<string, { s: string; d: string }> = {};
  for (const id of ids) {
    const s = filed.get(id);
    if (s) skills[id] = { s: s.id, d: s.domain };
  }
  return view(
    await insertRun({
      studentId: clerkId,
      kind: "practice-set",
      runKey: `practice-set:${scope}:${crypto.randomUUID()}`,
      scope,
      form: {
        title,
        grading: "instant",
        sections: [{ key: "main", title, subject, seconds: null, questionIds: ids }],
        play: { mode: "review", skillId: skill?.id, skills },
      },
      snapshots: ids.map((id) => bank.snapshots.get(id)!),
      sequence: ids,
      items: bank.items,
    })
  );
}

const ACTIVITY: Record<PlayForm["mode"], CoinActivity> = {
  set: "skill-set",
  daily: "daily-ten",
  endless: "endless",
  review: "review",
  trial: "time-trial",
};

/** The best endless run before this one, on the same scope. */
async function bestEndless(clerkId: string, scope: string, runId: string): Promise<number> {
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
    .eq("scope", scope)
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

/**
 * When a portal run (or a Daily 10) finishes: moves the 72 skills' levels by the founder's rules,
 * banks the coins, and says what happened for the ending. Never throws: a failure here leaves the
 * run finished without these extras.
 */
export async function finishPlay(
  run: RunRecord,
  responses: readonly RunResponse[],
  result: RunResult
): Promise<PlayResult | undefined> {
  const play = run.form.play;
  if (!play) return undefined;
  try {
    const clerkId = run.studentId;
    const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
    const [filed, { levels, stored }, before, multiplier, walletBefore] = await Promise.all([
      play.skillId && play.mode === "set"
        ? Promise.resolve(new Map<string, ReturnType<typeof skill72>>())
        : skills72Of(
            rows.map((r) => ({
              questionId: r.questionId,
              catalogSkillId: r.skillId,
              sourceId: sourceInRun(run.form, r.questionId),
            }))
          ),
      // the levels before this run: its own answers, saved already, must not move them twice
      loadLevels72(clerkId, run.id),
      answeredBefore(
        clerkId,
        run.id,
        rows.map((r) => r.questionId)
      ),
      currentMultiplierRead(clerkId),
      // an earlier run's unpaid coins are banked first, so the count-up starts from the true balance
      payUnpaidRunCoins(clerkId).then(() => coinBalance(clerkId)),
    ]);
    const skillOf = (r: RunResponse) =>
      skill72(play.skills?.[r.questionId]?.s ?? "") ??
      (play.mode === "set" ? skill72(play.skillId ?? "") : filed.get(r.questionId)) ??
      null;
    const answers = rows.map((r) => ({
      questionId: r.questionId,
      skill: skillOf(r)?.name ?? "",
      skillId: skillOf(r)?.id ?? "",
      ok: r.isCorrect,
      rescued: play.rescued === r.questionId,
      ...(play.reviews?.includes(r.questionId) ? { review: true } : {}),
      seconds: r.seconds,
    }));
    const out: PlayResult = {
      mode: play.mode,
      answers: answers.map(({ skillId: _id, ...a }) => a),
      coins: { total: 0, lines: [], multiplier: multiplier ?? 1, walletBefore },
    };
    let levelsUp = 0;
    if (play.mode === "set" && play.skillId) {
      const skill = skill72(play.skillId)!;
      const from = levels.get(skill.id) ?? 0;
      const complete = rows.length >= (run.form.adaptive?.size ?? SET_SIZE);
      // an answer given with the hint open does not count toward the run (mastery.ts)
      const move = setMove(from, setAnswersOf(rows, play.rescued), complete);
      levelsUp = move.to - move.from;
      out.level = { skillId: skill.id, skill: skill.name, from: move.from, to: move.to };
      if (complete)
        await saveLevels72(clerkId, [
          { skillId: skill.id, level: move.to, sets: (stored.get(skill.id)?.sets ?? 0) + 1 },
        ]);
    }
    if (play.mode === "daily") {
      const moves = dailyMoves(
        (id) => levels.get(id) ?? 0,
        answers.filter((a) => a.skillId).map((a) => ({ skillId: a.skillId, ok: a.ok }))
      );
      levelsUp = moves.filter((m) => m.to > m.from).length;
      out.moves = moves.map((m) => ({ ...m, skill: skill72(m.skillId)?.name ?? "" }));
      await saveLevels72(
        clerkId,
        moves.map((m) => ({
          skillId: m.skillId,
          level: m.to,
          sets: stored.get(m.skillId)?.sets ?? 0,
        }))
      );
      const [days, saved] = await Promise.all([
        dailyTenDays(clerkId).catch(() => [] as string[]),
        savedDays(clerkId),
      ]);
      const today = run.scope ?? "";
      const run_ = streaks([...new Set([...days, ...saved, today])].filter(Boolean).sort(), today);
      out.streak = { days: result.streak ?? run_.current, best: run_.longest };
    }
    // every skill touched moves along its spaced-review schedule (a miss: back tomorrow)
    await saveReviewOutcomes(
      clerkId,
      answers.map((a) => ({ skillId: a.skillId, ok: a.ok || a.rescued })),
      play.mode === "daily" && run.scope ? run.scope : utcDayKey(new Date())
    ).catch(() => undefined);
    if (play.mode === "endless") {
      out.endless = {
        run: answers.filter((a) => a.ok).length,
        best: await bestEndless(clerkId, run.scope ?? "", run.id),
        hearts: play.hearts ?? HEARTS,
      };
    }
    const earned = coinsFor({
      activity: ACTIVITY[play.mode],
      answers: rows.map((r) => ({
        ok: r.isCorrect,
        difficulty: r.difficulty,
        level: levels.get(skillOf(r)?.id ?? "") ?? 0,
        before: before.get(r.questionId) ?? 0,
      })),
      levelsUp,
      streakDays: out.streak?.days,
      multiplier: multiplier ?? 1,
    });
    const paid = await bankRunCoins(
      clerkId,
      `run:${run.id}`,
      ACTIVITY[play.mode],
      earned,
      multiplier,
      utcDayKey(new Date())
    );
    out.coins = { ...paid, multiplier: multiplier ?? 1, walletBefore };
    return out;
  } catch (error) {
    console.error("[play] finish extras", error instanceof Error ? error.message : error);
    return undefined;
  }
}

/** The Second chance's pass, as Rewards names it. */
const SECOND_CHANCE = "Second chance";

/**
 * A Second chance (founder, 2026-11-16): after a miss in a skill set, the student spends one they
 * bought on Rewards and the miss counts as right for the level. One a set. If the set already
 * finished, its level is worked out again.
 */
export async function spendSecondChance(
  clerkId: string,
  runId: string,
  questionId: string
): Promise<RunView> {
  const run = await getOwnedRun(runId, clerkId);
  const play = run?.form.play;
  if (!run || play?.mode !== "set" || play.rescued) throw new Error("No second chance here");
  const responses = await loadResponses(run.id);
  const miss = responses.find((r) => r.questionId === questionId && !r.isCorrect);
  if (!miss) throw new Error("No second chance here");
  // spend the pass first, in one step in the database (portal_use_pass, migration 20261122040100)
  const { data: used, error } = await db().rpc("portal_use_pass", {
    p_student: clerkId,
    p_pass: SECOND_CHANCE,
  });
  if (error || used !== true) throw new Error("No second chances left");
  const form: RunForm = { ...run.form, play: { ...play, rescued: questionId } };
  let next: RunRecord = { ...run, form };
  await updateRun(run.id, clerkId, { form });
  // a finished set: its level again, with the miss put right
  if (run.completedAt && run.result?.play?.level && play.skillId) {
    const level = run.result.play.level;
    const rows = [...responses].sort((a, b) => a.ordinal - b.ordinal);
    const move = setMove(level.from, setAnswersOf(rows, questionId), true);
    const answers = run.result.play.answers.map((a) =>
      a.questionId === questionId ? { ...a, rescued: true } : a
    );
    const result: RunResult = {
      ...run.result,
      play: { ...run.result.play, answers, level: { ...level, to: move.to as Level72 } },
    };
    if (move.to > level.to) {
      // the run's multiplier (its day's when its coins are still unpaid; null: unread, none banked)
      const multiplier = await runMultiplier(clerkId, run.result.play.coins);
      const earned = coinsFor({
        activity: "skill-set",
        answers: [],
        levelsUp: move.to - level.to,
        multiplier: multiplier ?? 1,
      });
      const unpaid = result.play!.coins.unpaid;
      // the multiplier still unread: kept unpaid under its own key, paid with the run's coins later
      if (multiplier === null && unpaid)
        result.play!.coins = {
          ...result.play!.coins,
          unpaid: { ...unpaid, secondChance: earned.lines },
        };
      // its own one-time key, apart from the run's (paid or unpaid)
      if (multiplier !== null) {
        await bankCoins(clerkId, `run:${run.id}:second-chance`, "skill-set", earned);
        result.play!.coins = {
          ...result.play!.coins,
          total: result.play!.coins.total + earned.total,
          lines: [
            ...result.play!.coins.lines,
            { label: "Second chance level up", coins: earned.total },
          ],
        };
      }
      const { stored } = await loadLevels72(clerkId);
      await saveLevels72(clerkId, [
        {
          skillId: play.skillId,
          level: move.to as Level72,
          sets: stored.get(play.skillId)?.sets ?? 1,
        },
      ]);
    }
    await updateRun(run.id, clerkId, { result });
    next = { ...next, result };
  }
  return buildView(next, responses);
}

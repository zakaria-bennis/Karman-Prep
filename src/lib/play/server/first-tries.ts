/*
 * Server only. The coins for a skill's first try (founder, 2026-12-29): 25 the first time a skill is tried,
 * once for ever. An answer is a try, right or wrong; a question left blank is not. Each skill has an award
 * row of its own under `first-try:<skill>:<student>`, the table's primary key, so the same round handed in
 * twice, or two rounds finishing at once, pay a skill once.
 *
 * What a student tried before these coins existed pays nothing: every answer given before PAID_SINCE, in a run
 * or in catalog practice. An answer given since then never blocks a skill: where the round it was in paid the
 * skill, the award is there, and where it did not (catalog practice, set by a tutor, pays no coins), the skill's
 * next try in a round pays. So the search for earlier tries reads a span that has ended and never grows, and it
 * is not made at all when each of the round's skills has its award.
 *
 * The move from 72 skills to 79 changes which skill a question is filed under, so an old answer is read three
 * ways, and any of them is enough:
 *   - the skill its run wrote down when it was made, which the move does not touch;
 *   - the question's skill now, and the one it was first filed under (question_skills72 keeps it for good);
 *   - for a skill that is new in the 79, the older sub-skills it was cut out of (skill-bridge.ts), so it is
 *     not paid to a student who met the same questions under the older skill, before the move or after it.
 * Every ID goes through currentSkillId: an ended skill counts as the one that carries on for it. No migration.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll, readAllCounted } from "@/lib/db/read-all";
import {
  skillOfAnswer,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { firstTryCoinKey } from "@/lib/coins/award-keys";
import { firstTryShares } from "@/lib/coins/earn";
import { NEW_IN_79, currentSkillId, isSkill72Id } from "@/lib/skills/ids72";
import { ownersOf, readsSubSkill } from "@/lib/skills/own-levels";
import type { SkillAnswer } from "@/lib/student/skill-levels-server";
import { creditOf } from "@/lib/subskills/map";
import type { RunBank } from "./coins";

const db = () => createAdminClient() as unknown as SupabaseClient;

type Filed = { skill_id: string; classifier_a?: string | null; judge?: string | null };
type OldRun = {
  id: string;
  skill: string | null;
  skills: Record<string, { s: string }> | null;
};
type OldAnswer = { run_id: string; question_id: string; skill_id: string } & WithQuestionOrigin;

const ORIGIN_AND_FILING =
  "quiz_questions(origin, checks:generator->checks, question_skills72(skill_id, classifier_a, judge))";

const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

/** The skills one old answer was a try of. Pure. */
export function skillsOfOldAnswer(a: OldAnswer, run: Pick<OldRun, "skill" | "skills">): string[] {
  const { subSkillId } = creditOf(a.question_id, sourceOfAnswer(a), a.skill_id);
  const question = one(a.quiz_questions);
  const filed = one(question?.question_skills72) as Filed | null;
  const first = filed?.judge ?? filed?.classifier_a;
  const under = (skill_id: string) =>
    skillOfAnswer(
      {
        question_id: a.question_id,
        quiz_questions: { ...question, question_skills72: { skill_id } },
      },
      subSkillId
    );
  return [
    ...[run.skills?.[a.question_id]?.s ?? run.skill ?? ""].filter(isSkill72Id).map(currentSkillId),
    ...ownersOf({ subSkillId, skill72: filed && under(filed.skill_id) }),
    // a question whose first filing was not kept: every skill its sub-skill stands behind
    ...ownersOf({ subSkillId, skill72: first && under(first) }),
    ...NEW_IN_79.filter((id) => readsSubSkill(id, subSkillId)),
  ];
}

/** The skills these awards paid a first try of. An award's key as the wallet reads it: `play:<source>:<key>`
 *  (portal/rewards.ts). Pure. */
export const paidFirstTries = (keys: readonly string[]): string[] =>
  keys.flatMap((k) => {
    const id = /^play:[^:]+:first-try:([^:]+):/.exec(k)?.[1];
    return id ? [currentSkillId(id)] : [];
  });

/** When a first try began to pay. Never later than the day it went live: an answer given in between would hold
 *  its skill back unpaid. Earlier only means a skill tried in those hours pays on its next try. */
export const PAID_SINCE = "2026-12-29T00:00:00Z";

/** The skills tried in runs before the first try paid coins: two reads side by side, each held to the time before
 *  by its index (student, then date). A student who came later has none in either. */
async function triedInOldRuns(clerkId: string, runId: string): Promise<string[]> {
  const [runs, answers] = await Promise.all([
    readAll<OldRun>((from, to) =>
      db()
        .from("quiz_runs")
        .select("id, skill:form->play->>skillId, skills:form->play->skills")
        .eq("student_id", clerkId)
        .in("kind", ["daily-ten", "practice-set", "domain-quiz", "time-trial"])
        .lt("started_at", PAID_SINCE)
        .order("started_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
        .overrideTypes<OldRun[], { merge: false }>()
    ),
    readAllCounted<OldAnswer>((from, to, count) =>
      db()
        .from("quiz_run_responses")
        .select(`run_id, question_id, skill_id, ${ORIGIN_AND_FILING}`, count)
        .eq("student_id", clerkId)
        .lt("answered_at", PAID_SINCE)
        .neq("run_id", runId)
        .neq("student_answer", "")
        // the index's own order: by id alone the database may walk every student's answers for them
        .order("answered_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);
  const byId = new Map(runs.map((r) => [r.id, r]));
  // an answer in a run of another kind (a level check, a full test) is not a try
  return answers.flatMap((a) => {
    const run = byId.get(a.run_id);
    return run ? skillsOfOldAnswer(a, run) : [];
  });
}

/** The skills this student tried before a first try paid coins. `practice`: their catalog practice answers.
 *  Null when any of it could not be read: nothing is paid then, and the skill's next try pays. */
export async function triedBefore(
  clerkId: string,
  runId: string,
  practice: Promise<readonly SkillAnswer[]>
): Promise<Set<string> | null> {
  try {
    const [runs, catalog] = await Promise.all([triedInOldRuns(clerkId, runId), practice]);
    const since = Date.parse(PAID_SINCE);
    return new Set([
      ...runs,
      // kept with no skill of its own: its question's skill now, and all its sub-skill stands behind
      ...catalog
        .filter((a) => new Date(a.at).getTime() < since)
        .flatMap((a) => [...ownersOf(a), ...ownersOf({ subSkillId: a.subSkillId })]),
    ]);
  } catch (error) {
    console.error("[play] earlier tries not read", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Which of the skills a round answered are tried for the first time. `keys`: the student's awards, null when
 *  unread. The earlier tries are searched only for a skill with no award yet. Never throws. */
export async function newlyTried(
  clerkId: string,
  runId: string,
  answered: readonly string[],
  keys: readonly string[] | null,
  practice: Promise<readonly SkillAnswer[]>
): Promise<string[]> {
  if (!keys) return [];
  const paid = new Set(paidFirstTries(keys));
  const left = [...new Set(answered)].filter((id) => !paid.has(id));
  if (!left.length) return [];
  const tried = await triedBefore(clerkId, runId, practice);
  return tried ? left.filter((id) => !tried.has(id)) : [];
}

/** Banks a finished run's coins under its own key and the first try of each of these skills, each once for
 *  ever, in one write: all of it lands or none does. `held`: the run's coins are in the wallet (or it earned
 *  none). `tries`: what this run was paid for: a skill another run was paid for is left out, and one this
 *  same run banked before its request stopped is counted. Never throws. */
export async function bankRunCoins(
  clerkId: string,
  runId: string,
  { key, source, earned }: Pick<RunBank, "key" | "source" | "earned">,
  skillIds: readonly string[]
): Promise<{ held: boolean; tries: { skills: number; coins: number } }> {
  const { multiplier } = earned;
  const shares = firstTryShares(skillIds.length, multiplier);
  const rows = [
    ...(earned.total > 0
      ? [
          {
            award_key: key,
            coins: Math.min(100000, Math.round(earned.total)),
            detail: { lines: earned.lines, multiplier },
          },
        ]
      : []),
    ...skillIds.map((id, i) => ({
      award_key: firstTryCoinKey(clerkId, id),
      coins: shares[i],
      detail: { firstTry: id, run: runId, multiplier },
    })),
  ].map((r) => ({ ...r, student_id: clerkId, source }));
  type Kept = { award_key: string; coins: number; detail: { run?: string } };
  const paid = (kept: readonly Kept[]) => {
    const mine = kept.filter((r) => r.detail.run === runId);
    return {
      held: earned.total <= 0 || kept.some((r) => r.award_key === key),
      tries: { skills: mine.length, coins: mine.reduce((n, r) => n + r.coins, 0) },
    };
  };
  if (!rows.length) return paid([]);
  const awards = () => db().from("student_coin_awards");
  try {
    const { data, error } = await awards()
      .upsert(rows, { onConflict: "award_key", ignoreDuplicates: true })
      .select("award_key, coins, detail");
    if (error) throw error;
    if (data?.length === rows.length) return paid(data as Kept[]);
  } catch (error) {
    console.error("[play] coins not banked", error instanceof Error ? error.message : error);
  }
  // some were there already, or the write's answer was lost: what is there now
  try {
    const { data, error } = await awards()
      .select("award_key, coins, detail")
      .eq("student_id", clerkId)
      .in(
        "award_key",
        rows.map((r) => r.award_key)
      );
    if (error) throw error;
    return paid((data ?? []) as Kept[]);
  } catch (error) {
    console.error("[play] banked coins not read", error instanceof Error ? error.message : error);
    return paid([]);
  }
}

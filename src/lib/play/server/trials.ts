/*
 * Server only. Time trials on one to three skills, a domain or a section (founder, 2026-11-20 and
 * 2026-12-22). A section trial is a whole module (src/lib/assembler/time-trial-run.ts). The others are
 * the same machinery on 15 to 20 questions from the skills' pools. The first round is at the real SAT's
 * time, then 0.9 and 0.8 of it, each after a pass (src/lib/student/time-trial.ts). A skill keeps its own
 * pace, whichever trials it was in; a domain keeps its own rounds.
 */
import "server-only";
import { loadQuizAccess } from "@/lib/assembler/plan-gate";
import { assertEnoughForTrial } from "@/lib/assembler/plan-limit";
import {
  answeredInRuns,
  findOpenRun,
  latestFinishedRun,
  loadResponses,
} from "@/lib/assembler/run-store";
import { insertOneStart } from "@/lib/assembler/one-start";
import { openView } from "@/lib/assembler/run-picks";
import type { RunView } from "@/lib/assembler/run-types";
import { buildView } from "@/lib/assembler/run-view";
import {
  abandonStaleTrial,
  loadBaselineAnswers,
  startTimeTrial,
  trialTimeIsUp,
} from "@/lib/assembler/time-trial-run";
import type { SupabaseClient } from "@supabase/supabase-js";
import { scopesBefore } from "../scopes-before";
import { currentSkillId, SKILLS72 } from "@/lib/skills/ids72";
import { createAdminClient } from "@/lib/supabase/server";
import { stableHash } from "@/lib/catalog-practice/picker";
import {
  baselineAccuracy,
  DEFAULT_BASELINE,
  nextStanding,
  skillsStanding,
  TRIAL_QUESTIONS,
  trialSeconds,
  type TrialRoundResult,
  type TrialStanding,
  type TrialStart,
} from "@/lib/student/time-trial";
import type { TrialScope } from "../types";
import { trialName } from "../trial-name";
import { scopeKey, skillsOf } from "./play-runs";
import { pool72 } from "./pool72";
import type { Allowed } from "./student-id";

/** A skill or domain round of fewer would not mean much. */
const MIN_QUESTIONS = 4;

export const trialSize = (scope: Exclude<TrialScope, { kind: "section" }>) =>
  scope.kind === "domain"
    ? TRIAL_QUESTIONS.domain
    : TRIAL_QUESTIONS.skills[skillsIn(scope).length - 1];

const skillsIn = (scope: TrialScope) =>
  scope.kind === "skills" ? SKILLS72.filter((s) => scope.skillIds.includes(s.id)) : skillsOf(scope);
const keyOf = (scope: TrialScope) =>
  scope.kind === "section"
    ? sectionOf(scope)
    : `trial:${scope.kind === "skills" ? `skills:${[...scope.skillIds].sort().join("+")}` : scopeKey(scope)}`;

/** The scope's next pace. A skill's comes from the newest trial it was in, alone or in a group. */
async function standingOf(clerkId: string, scope: TrialScope): Promise<TrialStanding> {
  if (scope.kind === "section" || scope.kind === "domain") {
    const finished = await latestFinishedRun(clerkId, "time-trial", keyOf(scope));
    return nextStanding(finished?.result?.trial ?? null);
  }
  return skillsStanding(
    skillsIn(scope).map((s) => s.id),
    await finishedSkillTrials(clerkId)
  );
}

async function finishedSkillTrials(clerkId: string) {
  const { data, error } = await (createAdminClient() as unknown as SupabaseClient)
    .from("quiz_runs")
    .select("scope, trial:result->trial")
    .eq("student_id", clerkId)
    .eq("kind", "time-trial")
    .like("scope", "trial:skill%")
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false })
    .limit(200);
  if (error) throw new Error("Saved run could not be loaded");
  return ((data ?? []) as { scope: string; trial: TrialRoundResult | null }[]).flatMap((r) =>
    r.trial
      ? [{ skillIds: r.scope.split(":")[2].split("+").map(currentSkillId), trial: r.trial }]
      : []
  );
}

/** The scope's next round (or the open one), for its start page. */
export async function trialStanding(
  clerkId: string,
  scope: TrialScope
): Promise<{ start: TrialStart; open: boolean; questions: number; seconds: number }> {
  const key = keyOf(scope);
  const [open, standing, answers] = await Promise.all([
    findOpenRun(clerkId, "time-trial", scopesBefore(key)),
    standingOf(clerkId, scope),
    loadBaselineAnswers(clerkId, scope.kind !== "section").catch(() => []),
  ]);
  const section = subjectOfScope(scope);
  // a round whose time is up is set aside on Start (abandonStaleTrial): the next one is shown
  const live = open && !trialTimeIsUp(open) ? open : null;
  const start: TrialStart = live?.form.trial
    ? { ...live.form.trial, baseline: live.form.trial.baseline ?? DEFAULT_BASELINE }
    : {
        ...standing,
        baseline: baselineAccuracy(
          section,
          answers,
          Date.now(),
          skillsIn(scope).map((s) => s.id)
        ),
      };
  const questions = scope.kind === "section" ? undefined : trialSize(scope);
  return {
    start,
    open: !!live,
    questions: questions ?? (section === "math" ? 22 : 27),
    seconds: trialSeconds(section, start.multiplier, questions),
  };
}

const sectionOf = (scope: TrialScope & { kind: "section" }) =>
  scope.section === "Math" ? "math" : "reading";

function subjectOfScope(scope: TrialScope): "math" | "reading" {
  if (scope.kind === "section") return sectionOf(scope);
  return skillsIn(scope)[0]?.section === "Math" ? "math" : "reading";
}

/** Starts the scope's next round, resumes the open one while its time lasts, or sets an expired,
 *  one with no answer aside and starts the next (abandonStaleTrial). */
export async function startTrial(
  clerkId: string,
  scope: TrialScope,
  /** Made ready behind its placard: the clock waits for Start (time-trial-run.ts, beginTrial). */
  wait = false,
  allowed?: Allowed
): Promise<RunView> {
  if (scope.kind === "section") return startTimeTrial(clerkId, sectionOf(scope), wait, allowed);
  const skills = skillsIn(scope);
  if (!skills.length) throw new Error("Practice session is unavailable");
  const key = keyOf(scope);
  // everything the round needs that does not wait on the plan is read beside the open run
  // (speed pass, 2026-12-03); the open run still wins, and the plan's limit is met only after it
  const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);
  const openRead = early(findOpenRun(clerkId, "time-trial", scopesBefore(key)));
  const accessRead = early(loadQuizAccess(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const standingRead = early(standingOf(clerkId, scope));
  const answersRead = early(loadBaselineAnswers(clerkId, true).catch(() => []));
  const skillIds = skills.map((s) => s.id);
  const size = trialSize(scope);
  const perSkill = Math.max(12, Math.ceil((size * 3) / skills.length));
  await allowed;
  const open = await openRead;
  // the questions of a round just set aside count as seen for the next one: they come after
  // never-answered ones, but a small skill pool still fills the round with them
  let looked: ReadonlySet<string> = new Set();
  if (open) {
    const responses = await loadResponses(open.id);
    const setAside = await abandonStaleTrial(open, responses, Date.now(), await accessRead);
    if (!setAside) return openView(open, responses);
    looked = setAside;
  }
  const access = await accessRead;
  assertEnoughForTrial(access, MIN_QUESTIONS);
  const section = subjectOfScope(scope);
  const [standing, history, pool, answers] = await Promise.all([
    standingRead,
    heard,
    pool72(skillIds, access.maxDifficulty, access.practiceSet, perSkill, {
      answered: heard,
      student: clerkId,
    }),
    answersRead,
  ]);
  const start: TrialStart = {
    ...standing,
    baseline: baselineAccuracy(
      section,
      answers,
      Date.now(),
      skillsIn(scope).map((s) => s.id)
    ),
  };
  // never-answered (and not in the round just set aside) first, then a spread of difficulty, one
  // question a family
  const seed = `${clerkId}:${key}:${Date.now()}`;
  const seen = (id: string) => (history.has(id) || looked.has(id) ? 1 : 0);
  const families = new Set<string>();
  const inTurn = new Map<string, number>();
  const picked = [...pool.items]
    .sort(
      (a, b) =>
        seen(a.id) - seen(b.id) || stableHash(`${seed}:${a.id}`) - stableHash(`${seed}:${b.id}`)
    )
    .filter((i) => (families.has(i.family) ? false : (families.add(i.family), true)))
    // the skills take turns, so each has its share of the round
    .map((item) => {
      const turn = inTurn.get(item.skill72) ?? 0;
      inTurn.set(item.skill72, turn + 1);
      return { item, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .slice(0, Math.min(size, access.questionsLeft ?? size))
    .map((x) => x.item)
    .sort((a, b) => a.difficulty - b.difficulty);
  if (picked.length < MIN_QUESTIONS)
    throw new Error("No distinct approved questions are available");
  const ids = picked.map((i) => i.id);
  const name = trialName(scope);
  const { run, made } = await insertOneStart(
    {
      studentId: clerkId,
      kind: "time-trial",
      scope: key,
      form: {
        title: "Time trial",
        grading: "end",
        trial: start,
        ...(wait ? { waiting: true as const } : {}),
        play: {
          mode: "trial",
          scope,
          practiceSet: access.practiceSet,
          skills: Object.fromEntries(picked.map((i) => [i.id, { s: i.skill72, d: i.domain72 }])),
        },
        sections: [
          {
            key: section === "reading" ? "rw1" : "m1",
            title: `${name}, round ${start.round}`,
            subject: section,
            seconds: trialSeconds(section, start.multiplier, ids.length),
            questionIds: ids,
          },
        ],
      },
      snapshots: ids.map((id) => pool.snapshots.get(id)!),
      items: picked,
      sequence: [],
    },
    `time-trial:${key}`,
    { open, answered: history }
  );
  return made ? buildView(run, []) : openView(run, await loadResponses(run.id));
}

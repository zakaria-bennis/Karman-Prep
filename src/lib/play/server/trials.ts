/*
 * Server only. Time trials on a skill, a domain or a section (founder, 2026-11-20: "there are skill,
 * domain and section trials, all working the same way"). A section trial is the existing one
 * (src/lib/assembler/time-trial-run.ts). A skill or domain trial is the same machinery on a smaller
 * module from the 72 skills' pools: it starts at 1.25 times the real SAT time and steps down 0.05 a
 * round to 0.75 while accuracy holds, each scope keeping its own rounds.
 */
import "server-only";
import { loadQuizAccess, PlanLimitError } from "@/lib/assembler/plan-gate";
import {
  answeredInRuns,
  findOpenRun,
  insertRun,
  latestFinishedRun,
  loadResponses,
} from "@/lib/assembler/run-store";
import type { RunView } from "@/lib/assembler/run-types";
import { buildView } from "@/lib/assembler/run-view";
import {
  abandonStaleTrial,
  loadBaselineAnswers,
  startTimeTrial,
  trialTimeIsUp,
} from "@/lib/assembler/time-trial-run";
import { stableHash } from "@/lib/catalog-practice/picker";
import {
  baselineAccuracy,
  DEFAULT_BASELINE,
  nextStanding,
  trialSeconds,
  type TrialStart,
} from "@/lib/student/time-trial";
import type { PlayScope } from "../types";
import { scopeKey, scopeName, skillsOf } from "./play-runs";
import { pool72 } from "./pool72";

/** Questions in a skill trial and a domain trial (a section trial is a whole module). */
export const TRIAL_SIZE = { skill: 8, domain: 12 } as const;

/** The scope's next round (or the open one), for its start page. */
export async function trialStanding(
  clerkId: string,
  scope: PlayScope
): Promise<{ start: TrialStart; open: boolean; questions: number; seconds: number }> {
  const key = scope.kind === "section" ? sectionOf(scope) : `trial:${scopeKey(scope)}`;
  const [open, finished, answers] = await Promise.all([
    findOpenRun(clerkId, "time-trial", key),
    latestFinishedRun(clerkId, "time-trial", key),
    loadBaselineAnswers(clerkId).catch(() => []),
  ]);
  const section = subjectOfScope(scope);
  // a round whose time is up is set aside on Start (abandonStaleTrial): the next one is shown
  const live = open && !trialTimeIsUp(open) ? open : null;
  const start: TrialStart = live?.form.trial
    ? { ...live.form.trial, baseline: live.form.trial.baseline ?? DEFAULT_BASELINE }
    : {
        ...nextStanding(finished?.result?.trial ?? null),
        baseline: baselineAccuracy(section, answers),
      };
  const questions = scope.kind === "section" ? undefined : TRIAL_SIZE[scope.kind];
  return {
    start,
    open: !!live,
    questions: questions ?? (section === "math" ? 22 : 27),
    seconds: trialSeconds(section, start.multiplier, questions),
  };
}

const sectionOf = (scope: PlayScope & { kind: "section" }) =>
  scope.section === "Math" ? "math" : "reading";

function subjectOfScope(scope: PlayScope): "math" | "reading" {
  if (scope.kind === "section") return sectionOf(scope);
  return skillsOf(scope)[0]?.section === "Math" ? "math" : "reading";
}

/** Starts the scope's next round, resumes the open one while its time lasts, or sets an expired,
 *  unsubmitted one aside and starts the next (abandonStaleTrial). */
export async function startTrial(clerkId: string, scope: PlayScope): Promise<RunView> {
  if (scope.kind === "section") return startTimeTrial(clerkId, sectionOf(scope));
  const skills = skillsOf(scope);
  if (!skills.length) throw new Error("Practice session is unavailable");
  const key = `trial:${scopeKey(scope)}`;
  // everything the round needs that does not wait on the plan is read beside the open run
  // (speed pass, 2026-12-03); the open run still wins, and the plan's limit is met only after it
  const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);
  const openRead = findOpenRun(clerkId, "time-trial", key);
  const accessRead = early(loadQuizAccess(clerkId));
  const heard = early(answeredInRuns(clerkId));
  const finishedRead = early(latestFinishedRun(clerkId, "time-trial", key));
  const answersRead = early(loadBaselineAnswers(clerkId).catch(() => []));
  const skillIds = skills.map((s) => s.id);
  const perSkill = Math.max(
    12,
    Math.ceil((TRIAL_SIZE[scope.kind === "skill" ? "skill" : "domain"] * 3) / skills.length)
  );
  const open = await openRead;
  // the questions of a round just set aside count as seen for the next one: they come after
  // never-answered ones, but a small skill pool still fills the round with them
  let looked: ReadonlySet<string> = new Set();
  if (open) {
    const responses = await loadResponses(open.id);
    const setAside = await abandonStaleTrial(open, responses);
    if (!setAside) return buildView(open, responses);
    looked = setAside;
  }
  const access = await accessRead;
  if (access.questionsLeft === 0)
    throw new PlanLimitError("You have used the Free plan's 100 questions.");
  const section = subjectOfScope(scope);
  const [finished, history, pool, answers] = await Promise.all([
    finishedRead,
    heard,
    pool72(skillIds, access.maxDifficulty, access.practiceSet, perSkill, {
      answered: heard,
      student: clerkId,
    }),
    answersRead,
  ]);
  const start: TrialStart = {
    ...nextStanding(finished?.result?.trial ?? null),
    baseline: baselineAccuracy(section, answers),
  };
  // never-answered (and not in the round just set aside) first, then a spread of difficulty, one
  // question a family
  const seed = `${clerkId}:${key}:${Date.now()}`;
  const seen = (id: string) => (history.has(id) || looked.has(id) ? 1 : 0);
  const families = new Set<string>();
  const picked = [...pool.items]
    .sort(
      (a, b) =>
        seen(a.id) - seen(b.id) || stableHash(`${seed}:${a.id}`) - stableHash(`${seed}:${b.id}`)
    )
    .filter((i) => (families.has(i.family) ? false : (families.add(i.family), true)))
    .slice(0, Math.min(TRIAL_SIZE[scope.kind], access.questionsLeft ?? TRIAL_SIZE[scope.kind]))
    .sort((a, b) => a.difficulty - b.difficulty);
  if (picked.length < 4) throw new Error("No distinct approved questions are available");
  const ids = picked.map((i) => i.id);
  const name = scopeName(scope);
  const run = await insertRun({
    studentId: clerkId,
    kind: "time-trial",
    runKey: `time-trial:${key}:${crypto.randomUUID()}`,
    scope: key,
    form: {
      title: "Time trial",
      grading: "end",
      trial: start,
      play: {
        mode: "trial",
        scope,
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
  });
  return buildView(run, []);
}

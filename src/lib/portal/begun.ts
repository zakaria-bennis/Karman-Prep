// What the student started and has not finished, so a list can say "4 of 10" and a level check left
// half way can be found again. Pure, safe on the client and the server.
import { isMistakeSet, mayFinish } from "@/lib/assembler/begun-run";
import { isClassScope } from "@/lib/play/class-scope";
import { WHOLE_REVIEW } from "@/lib/play/scopes-before";
import type { RunForm, RunRecord } from "@/lib/assembler/run-types";
import type { PlayForm } from "@/lib/play/types";
import { currentSkillId } from "@/lib/skills/ids72";

/** How many the level check asks, for one that is not made ready yet. */
const LEVEL_CHECK_QUESTIONS = 22;

/** How far into it they are. */
export type Begun = {
  answered: number;
  total: number;
  /** It can be finished though the plan's questions have run out since (assembler/begun-run.ts). */
  finishes?: true;
};

/** By what it is: "daily", "set:<skill>", "review:<skill>", "review:log", "level-check", "class:<assignment>",
 *  "domain:<domain>". */
export type BegunMap = Readonly<Record<string, Begun>>;

/** An open row of quiz_runs, as startPortalReads asks for it. */
export type OpenRunRow = {
  kind: string;
  scope: string | null;
  size: number | null;
  /** Started from the portal: what it is, and whether a wider plan began it (PlayForm). */
  mode?: PlayForm["mode"] | null;
  practiceSet?: boolean | null;
  grading?: RunForm["grading"] | null;
  sections:
    | { questionIds?: string[]; variants?: { easier: string[]; harder: string[] } | null }[]
    | null;
  quiz_run_responses: { question_id: string }[] | null;
  /** A timed part still being worked: its answers are kept here until it is handed in. */
  quiz_run_picks: { question_id: string; answer: string | null }[] | null;
};

const sizeOf = (r: OpenRunRow) =>
  r.size ??
  (r.sections ?? []).reduce(
    (n, s) =>
      n + (s.variants?.easier.length || s.variants?.harder.length || s.questionIds?.length || 0),
    0
  );

/** The key an open run is found by; null for one Today never lists (endless, a time trial, one set
 *  aside, another day's Daily 10). */
function keyOf(r: OpenRunRow, today: string): string | null {
  if (r.kind === "diagnostic") return "level-check";
  if (r.kind === "daily-ten") return r.scope === today ? "daily" : null;
  if (r.kind === "domain-quiz") return r.scope && `domain:${r.scope}`;
  if (r.kind !== "practice-set" || !r.scope) return null;
  if (r.scope.startsWith("set72:")) return `set:${currentSkillId(r.scope.slice("set72:".length))}`;
  if (isClassScope(r.scope)) return r.scope;
  if (!r.scope.startsWith("review:")) return null;
  // Start on every mistake opens a mistake set, never a review of picked ones that says right or wrong as it goes
  if (r.scope === WHOLE_REVIEW && r.grading !== "end") return null;
  return `review:${currentSkillId(r.scope.slice("review:".length))}`;
}

/** `rows` newest first: the newest open run of a kind is the one Start opens. One made ready ahead of
 *  its press holds no answers, so it is not something the student began. Only the level check is told of all the
 *  same while there is no score yet (`unscored`), made ready or not: it was offered once, at the end of the questions
 *  after the sign-up, and whoever closed the page before that found no way to it again. */
export function begunOf(rows: readonly OpenRunRow[], today: string, unscored = false): BegunMap {
  const out: Record<string, Begun> = {};
  const seen = new Set<string>();
  for (const r of rows) {
    const key = keyOf(r, today);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const total = sizeOf(r);
    const answered = new Set([
      ...(r.quiz_run_responses ?? []).map((a) => a.question_id),
      ...(r.quiz_run_picks ?? []).filter((a) => a.answer !== null).map((a) => a.question_id),
    ]).size;
    const play = r.mode ? { mode: r.mode, practiceSet: r.practiceSet ?? undefined } : undefined;
    const run = {
      kind: r.kind as RunRecord["kind"],
      form: { grading: r.grading ?? undefined, play },
    };
    // a mistake set with every answer in still waits to be handed in, until one of them is graded
    const waits = isMistakeSet(run) && !r.quiz_run_responses?.length;
    const offered = unscored && key === "level-check" && total > 0;
    if ((answered === 0 && !offered) || (answered >= total && !waits)) continue;
    const finishes = mayFinish(run, answered);
    out[key] = { answered, total, ...(finishes ? { finishes: true as const } : {}) };
  }
  if (unscored && !seen.has("level-check"))
    out["level-check"] = { answered: 0, total: LEVEL_CHECK_QUESTIONS };
  return out;
}

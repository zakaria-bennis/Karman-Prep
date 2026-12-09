/*
 * The Daily 10 ranks skills by their level and last practice (src/lib/daily-ten/select.ts), read from
 * student_skill_levels. Only the old quiz flows write that table: a skill set, endless run, review or
 * Daily 10 started from the portal never does (runs.ts, `moved` is null for a portal run). So for a
 * student who practices in the portal, every skill read as never practiced and "weak skills first"
 * picked at random (data audit, 2026-12-04). A sub-skill with saved answers and no saved level now
 * reads the level its answers give (the same rule, src/lib/student/levels.ts) and its last answer.
 * The level is the one before decay: the ranking applies decay from the last answer itself
 * (effective, levels/rules.ts), so a decayed level here was decayed twice (data audit review).
 */
import type { LevelState } from "@/lib/levels/rules";
import { climbState } from "@/lib/student/levels";

export interface AnsweredInSubSkill {
  subSkillId: string;
  correct: boolean;
  at: string | number;
  hint?: boolean;
}

const msOf = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));

/** `stored`, with a state for every sub-skill that has answers and no saved level. A saved level
 *  with newer answers keeps its level and takes the newer last practice, so the ranking does not
 *  read a skill practiced today as long untouched (data audit review, 2026-12-04). */
export function withAnswerStates(
  stored: ReadonlyMap<string, LevelState>,
  answers: readonly AnsweredInSubSkill[]
): Map<string, LevelState> {
  const out = new Map(stored);
  const bySub = new Map<string, AnsweredInSubSkill[]>();
  for (const a of answers) {
    if (!a.subSkillId) continue;
    const list = bySub.get(a.subSkillId);
    if (list) list.push(a);
    else bySub.set(a.subSkillId, [a]);
  }
  for (const [id, list] of bySub) {
    const saved = stored.get(id);
    if (saved) {
      let last = saved.lastPracticedAt ? Date.parse(saved.lastPracticedAt) : -Infinity;
      for (const a of list) {
        const ms = msOf(a.at);
        if (Number.isFinite(ms) && ms > last) last = ms;
      }
      if (Number.isFinite(last))
        out.set(id, { ...saved, lastPracticedAt: new Date(last).toISOString() });
      continue;
    }
    // the level before decay, its run, the answers counted and the last answer (foldAnswers)
    out.set(id, climbState(list));
  }
  return out;
}

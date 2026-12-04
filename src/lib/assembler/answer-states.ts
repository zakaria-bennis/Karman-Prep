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
import { climb } from "@/lib/student/levels";

export interface AnsweredInSubSkill {
  subSkillId: string;
  correct: boolean;
  at: string | number;
  hint?: boolean;
}

/** `stored`, with a state for every sub-skill that has answers and no saved level. */
export function withAnswerStates(
  stored: ReadonlyMap<string, LevelState>,
  answers: readonly AnsweredInSubSkill[]
): Map<string, LevelState> {
  const out = new Map(stored);
  const time = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));
  const bySub = new Map<string, AnsweredInSubSkill[]>();
  for (const a of answers) {
    if (!a.subSkillId || stored.has(a.subSkillId)) continue;
    bySub.set(a.subSkillId, [...(bySub.get(a.subSkillId) ?? []), a]);
  }
  for (const [id, list] of bySub) {
    const sorted = [...list].sort((x, y) => time(x.at) - time(y.at));
    const { level, run } = climb(sorted);
    const last = Math.max(...sorted.map((a) => time(a.at)).filter(Number.isFinite));
    out.set(id, {
      level,
      run,
      answered: sorted.length,
      lastPracticedAt: Number.isFinite(last) ? new Date(last).toISOString() : null,
    });
  }
  return out;
}

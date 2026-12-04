/*
 * The Daily 10 ranks skills by their level and last practice (src/lib/daily-ten/select.ts), read from
 * student_skill_levels. Only the old quiz flows write that table: a skill set, endless run, review or
 * Daily 10 started from the portal never does (runs.ts, `moved` is null for a portal run). So for a
 * student who practices in the portal, every skill read as never practiced and "weak skills first"
 * picked at random (data audit, 2026-12-04). A sub-skill with saved answers and no saved level now
 * reads the level its answers give (the same rule, src/lib/student/levels.ts) and its last answer.
 * Server only (its level rule is read from skill-levels-server.ts).
 */
import type { LevelState } from "@/lib/levels/rules";
import { levelsBySubSkill } from "@/lib/student/skill-levels-server";

export interface AnsweredInSubSkill {
  subSkillId: string;
  correct: boolean;
  at: string | number;
  hint?: boolean;
}

/** `stored`, with a state for every sub-skill that has answers and no saved level. */
export function withAnswerStates(
  stored: ReadonlyMap<string, LevelState>,
  answers: readonly AnsweredInSubSkill[],
  nowMs = Date.now()
): Map<string, LevelState> {
  const out = new Map(stored);
  const missing = answers.filter((a) => a.subSkillId && !stored.has(a.subSkillId));
  if (!missing.length) return out;
  const levels = levelsBySubSkill(missing, nowMs);
  const last = new Map<string, number>();
  const count = new Map<string, number>();
  for (const a of missing) {
    const at = typeof a.at === "number" ? a.at : Date.parse(a.at);
    if (Number.isFinite(at)) last.set(a.subSkillId, Math.max(last.get(a.subSkillId) ?? 0, at));
    count.set(a.subSkillId, (count.get(a.subSkillId) ?? 0) + 1);
  }
  for (const [id, level] of levels) {
    const at = last.get(id);
    out.set(id, {
      level,
      run: 0,
      answered: count.get(id) ?? 0,
      lastPracticedAt: at ? new Date(at).toISOString() : null,
    });
  }
  return out;
}

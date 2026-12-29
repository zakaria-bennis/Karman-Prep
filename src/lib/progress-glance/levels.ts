/*
 * Progress at a glance, for the people around a student: parents and school staff.
 * Levels follow the one rule in `src/lib/levels/rules.ts` (the same the student sees): New on
 * the first answer, then runs of 3, then 4 more, then 5 more right answers in a row; a level is
 * lost for every 4 weeks without practice, never below Learning. Practice answers carry no hint
 * flag yet, so every right answer counts toward the run. A level the quiz flows saved
 * (`student_skill_levels`, read by `loadSavedLevels`) wins when it is higher.
 *
 * Levels are per sub-skill (founder, 2026-11-08): each Domain lists its official skills'
 * sub-skills, the same squares the student sees (src/lib/subskills/).
 *
 * Only skill names, levels and counts leave this module. Never questions or answers.
 */
import type { SkillLevel } from "@/components/portal/skill-levels";
import { SKILL_DOMAINS } from "@/data/curriculum/skill-catalog";
import { officialSkillsIn } from "@/lib/subskills/taxonomy";
import { levelFromHistory } from "@/lib/levels/rules";

export interface PracticeAnswer {
  skillId: string;
  /** The answer's sub-skill (from its question). Without it the catalog skill is used. */
  subSkillId?: string;
  /** Its question's own Library skill, as tagged; null when none is on file. */
  skill72?: string | null;
  correct: boolean;
  /** ISO time the answer was given. */
  at: string;
  /** False for an answer that moves no level (a full test, the diagnostic, a time trial). */
  levels?: boolean;
  /** A hint was used on it (the level rule counts such an answer as wrong). */
  hint?: boolean;
}

export interface SkillGlance {
  id: string;
  label: string;
  level: SkillLevel;
}

export interface DomainGlance {
  id: string;
  label: string;
  subject: "math" | "reading";
  skills: SkillGlance[];
}

export interface ProgressGlance {
  domains: DomainGlance[];
  /** How many skills sit at each level, across both courses. */
  counts: Record<SkillLevel, number>;
  /** Share of the way to Conquered, 0 to 100, per course. */
  coursePercent: { math: number; reading: number };
}

/** Share of the way to Conquered across a course's skills, 0 to 100. */
export function coursePercent(levels: readonly number[]): number {
  if (!levels.length) return 0;
  const total = levels.reduce((sum, level) => sum + level, 0);
  return Math.round((total / (levels.length * 4)) * 100);
}

export function buildProgressGlance(
  answers: readonly PracticeAnswer[],
  now: Date = new Date(),
  /** Levels the quiz flows saved, after decay; the higher of the two shows. */
  stored: ReadonlyMap<string, SkillLevel> = new Map()
): ProgressGlance {
  const bySkill = new Map<string, PracticeAnswer[]>();
  for (const a of answers) {
    // only the answers that move levels on the student's own portal: no full test, diagnostic or
    // time trial (data audit review, 2026-12-04)
    if (a.levels === false) continue;
    const key = a.subSkillId ?? a.skillId;
    const list = bySkill.get(key) ?? [];
    list.push(a);
    bySkill.set(key, list);
  }
  const levelOf = (skillId: string): SkillLevel =>
    Math.max(
      levelFromHistory(
        (bySkill.get(skillId) ?? []).map((a) => ({
          correct: a.correct,
          at: a.at,
          // a hinted answer never counts toward a run, as on the student's portal
          usedHint: !!a.hint,
        })),
        now
      ).level,
      stored.get(skillId) ?? 0
    ) as SkillLevel;
  const counts: Record<SkillLevel, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  const domains: DomainGlance[] = SKILL_DOMAINS.map((d) => ({
    id: d.id,
    label: d.label,
    subject: d.subject,
    skills: officialSkillsIn(d.id)
      .flatMap((o) => o.subSkills)
      .map((s) => {
        const level = levelOf(s.id);
        counts[level] += 1;
        return { id: s.id, label: s.label, level };
      }),
  }));
  const levelsFor = (subject: "math" | "reading") =>
    domains.filter((d) => d.subject === subject).flatMap((d) => d.skills.map((s) => s.level));
  return {
    domains,
    counts,
    coursePercent: {
      math: coursePercent(levelsFor("math")),
      reading: coursePercent(levelsFor("reading")),
    },
  };
}

/** Skills at Understanding or above, out of all, for a short spoken label. */
export function strongCount(domain: DomainGlance): number {
  return domain.skills.filter((s) => s.level >= 3).length;
}

/**
 * One predicted score from a measured range (the diagnostic stores a low and a high): the
 * middle, rounded to the nearest 10 like SAT scores. The founder's rule: never show a range.
 */
export function predictedScore(low: number, high: number): number {
  const mid = (low + high) / 2;
  return Math.max(400, Math.min(1600, Math.round(mid / 10) * 10));
}

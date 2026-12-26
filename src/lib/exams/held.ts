/*
 * The exam's own check on past mistakes (founder's AI plan, 2026-12-22): a skill the tutor or a session had
 * found a wrong idea in, with every question on it right in this exam. An exam asks one or two questions on
 * most skills, so this says only that they were right this time, never that the skill is mastered. Pure.
 */
import { skill72 } from "@/lib/skills/ids72";
import type { StudentNote } from "@/lib/student-memory/notes";

/** The one a parent hears about: two questions at least, since one right answer can be a guess. */
export const mendedOf = (held: readonly HeldSkill[] | undefined): Mended | undefined => {
  const best = held?.find((s) => s.name && s.total >= 2);
  return best && { name: best.name, total: best.total };
};
export type Mended = Pick<HeldSkill, "name" | "total">;

export interface HeldSkill {
  skillId: string;
  name: string;
  /** Scored questions on it, all of them right. */
  total: number;
}

const MOST = 3;

/** `lastOn`: the day of the exam before, so a skill already praised then is not praised again. */
export function heldSkills(
  answers: readonly { skill72: string | null; correct: boolean; trial: boolean }[],
  notes: readonly StudentNote[],
  lastOn: string | null
): HeldSkill[] {
  const noted = new Set(
    notes
      .filter((n) => n.kind !== "taught" && (!lastOn || n.lastOn >= lastOn))
      .map((n) => n.skillId)
  );
  const by = Map.groupBy(
    answers.filter((a) => !a.trial && a.skill72 && noted.has(a.skill72)),
    (a) => a.skill72!
  );
  return [...by]
    .flatMap(([skillId, list]) =>
      list.every((a) => a.correct)
        ? [{ skillId, name: skill72(skillId)?.name ?? "", total: list.length }]
        : []
    )
    .filter((s) => s.name)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, MOST);
}

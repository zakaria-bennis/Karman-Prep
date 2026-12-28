// Tutor homework on a skill (2026-11-30): a tutor assigns one (tutor_homework, kind
// skill_practice, target_id the skill's id in src/lib/skills/ids72.ts). It opens that skill's page in
// the student's Library, and it is done once the student finishes that skill's set after it was
// assigned, so nobody has to mark it. Read by the student's Homework (src/lib/student/homework.ts)
// and by the tutor portal. Pure.
import { currentSkillId, isSkill72Id } from "@/lib/skills/ids72";

/** The scope the student portal's skill sets store (src/lib/play/server). */
const SET72 = "set72:";

export const skill72Href = (id: string): string =>
  `/dashboard/student?page=library&skill=${encodeURIComponent(id)}`;

export const isSkill72Target = (target: string | null): target is string =>
  !!target && isSkill72Id(target);

/** When a student finished the set an assignment asks for, or null while it is open. */
export function finishedAt(
  hw: { kind: string; target_id: string | null; created_at: string },
  runs: readonly { scope: string | null; completed_at: string | null }[]
): string | null {
  if (hw.kind !== "skill_practice" || !isSkill72Target(hw.target_id)) return null;
  // homework or a set from before a skill ended counts for the skill that carries on for it
  const want = currentSkillId(hw.target_id);
  const done = runs
    .filter(
      (r) =>
        r.scope?.startsWith(SET72) &&
        currentSkillId(r.scope.slice(SET72.length)) === want &&
        r.completed_at &&
        r.completed_at >= hw.created_at
    )
    .map((r) => r.completed_at as string)
    .sort();
  return done[0] ?? null;
}

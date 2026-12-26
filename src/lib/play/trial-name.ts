// What a time trial is called: its skill, its domain or its section; two or three skills together by the
// domain they share, or the section. Pure, safe on the client.
import { skill72 } from "@/lib/skills/ids72";
import type { TrialScope } from "./types";

export function trialName(scope: TrialScope): string {
  if (scope.kind === "section") return scope.section;
  if (scope.kind === "domain") return scope.domain;
  if (scope.kind === "skill") return skill72(scope.skillId)?.name ?? "Skill";
  const skills = scope.skillIds.flatMap((id) => skill72(id) ?? []);
  const domains = new Set(skills.map((s) => s.domain));
  return (domains.size === 1 ? skills[0]?.domain : skills[0]?.section) ?? "Skills";
}

/** What it is on, in full: two or three skills together are named one by one. */
export const trialNames = (scope: TrialScope): string =>
  scope.kind === "skills"
    ? scope.skillIds.flatMap((id) => skill72(id)?.name ?? []).join(", ")
    : trialName(scope);

export const trialScopeOf = (skillIds: readonly string[]): TrialScope =>
  skillIds.length > 1
    ? { kind: "skills", skillIds: [...skillIds] }
    : { kind: "skill", skillId: skillIds[0] };

// A run is kept under a scope that names its skill ("set72:m-circles"). One begun before a skill ended still carries the
// ended skill's name, so whoever looks for a run on the skill that carries on for it asks for both. Pure.
import { currentSkillId, endedInto } from "@/lib/skills/ids72";

const ONE = /^(set72:|review:|endless:skill:|trial:skill:)(.+)$/;
const SEVERAL = /^(trial:skills:)(.+)$/;

/** A scope, and the same one under any skill that has ended in one it names. */
export function scopesBefore(scope: string): string[] {
  const one = scope.match(ONE);
  if (one) return names(one[2]).map((id) => one[1] + id);
  const several = scope.match(SEVERAL);
  if (!several) return [scope];
  // the ids are kept in order (trials.ts, keyOf)
  return several[2]
    .split("+")
    .reduce<string[][]>((all, id) => all.flatMap((of) => names(id).map((n) => [...of, n])), [[]])
    .map((of) => several[1] + of.sort().join("+"));
}

const names = (id: string) => [currentSkillId(id), ...endedInto(currentSkillId(id))];

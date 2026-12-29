/*
 * The levels the Daily 10 aims by: the ones the student sees (2026-12-28). The ten is drawn from the
 * catalog's skills, and it once took their level from the older sub-skills, weakest first, so a student
 * with Gold in the Library went on getting easy questions. Each catalog skill now takes its level from
 * the Library skills it feeds. Pure.
 */
import { BRIDGE, olderLevel, type PortalLevel } from "@/lib/portal/skill-bridge";
import type { SkillLevel } from "@/lib/levels/rules";

/** What the student sees on each Library skill, by id: its level, and which ones they have begun. */
export type SeenLevels = {
  levels: ReadonlyMap<string, PortalLevel>;
  tried: ReadonlySet<string>;
};

/** The Library skills that draw from each catalog skill. A sub-skill's id starts with its skill's. */
const LIBRARY_OF = new Map<string, Set<string>>();
for (const [id, subs] of Object.entries(BRIDGE))
  for (const sub of subs) {
    const catalog = sub.split("--")[0];
    LIBRARY_OF.set(catalog, (LIBRARY_OF.get(catalog) ?? new Set()).add(id));
  }

/** A Library skill's level on the scale the ten's difficulties are set by. */
export const seenLevel = (id: string, seen: SeenLevels): SkillLevel =>
  olderLevel(seen.levels.get(id) ?? 0, seen.tried.has(id));

/**
 * A catalog skill's level: its weakest Library skill begun, so the ten brings that one back. `aim` is
 * the average of those begun, for a question whose own Library skill is not known yet.
 */
export function catalogLevel(
  catalogSkillId: string,
  seen: SeenLevels
): { level: SkillLevel; aim: SkillLevel } {
  const begun = [...(LIBRARY_OF.get(catalogSkillId) ?? [])]
    .filter((id) => seen.tried.has(id))
    .map((id) => seenLevel(id, seen));
  if (!begun.length) return { level: 0, aim: 0 };
  const average = begun.reduce<number>((a, b) => a + b, 0) / begun.length;
  return { level: Math.min(...begun) as SkillLevel, aim: Math.round(average) as SkillLevel };
}

/*
 * How the placement exam's modules are filled (founder, 2026-11-28): "Definitely make the harder
 * module one level harder than the easy module. Also, you can scatter difficulty level 4 in there if
 * you need to lower the difficulty of mod 1 and easy mod 2."
 *
 * Each section keeps the real exam's structure (scripts/exams/build-forms.ts --placement): the same
 * module sizes, Domain and skill counts and trial questions as the twenty exams. Only the difficulty
 * targets differ, and they are set here:
 *
 *   easier Module 2   60% rated 5, 40% rated 6           mean 5.4
 *   Module 1          40% rated 5, 40% rated 6, 20% 7    mean 5.8, between the two
 *   harder Module 2   60% rated 6, 40% rated 7           mean 6.4, one level above the easier
 *
 * No module aims at a 4. Module 1 and the easier Module 2 may take one only where a skill has nothing
 * rated 5 or 6 left; the harder Module 2 never takes anything below 5. Script-only: the app never
 * imports this file.
 */
import { assembleSection, type ModuleTarget, type SectionPanel } from "@/lib/sat-engine/assemble";
import type { ModuleKind } from "@/lib/sat-engine/blueprint";
import type { EngineItem, Section } from "@/lib/sat-engine/params";

/** The lowest rating the placement exam draws on at all (only as a fallback, see above). */
export const PLACEMENT_LOWEST = 4;

/** Target share of each 1-7 rating per module. */
export const PLACEMENT_TARGETS: Record<ModuleKind, ModuleTarget> = {
  module1: { mix: [0, 0, 0, 0, 0.4, 0.4, 0.2], lowest: PLACEMENT_LOWEST },
  easier: { mix: [0, 0, 0, 0, 0.6, 0.4, 0], lowest: PLACEMENT_LOWEST },
  harder: { mix: [0, 0, 0, 0, 0, 0.6, 0.4], lowest: 5 },
};

/**
 * One section of the placement exam from `pool` (questions already cleared to use: live, fit to show,
 * not in the twenty exams). `used` holds the families already taken and gains this section's.
 */
export function assemblePlacementSection(
  pool: readonly EngineItem[],
  section: Section,
  seed: string,
  used: Set<string>
): SectionPanel {
  const usable = pool.filter((item) => item.difficulty >= PLACEMENT_LOWEST);
  return assembleSection(usable, {
    section,
    level: "hard",
    seed,
    used,
    pretestPool: usable,
    targets: PLACEMENT_TARGETS,
  });
}

import type { Section } from "./skills72";
import { STRONG_LEVEL } from "@/lib/play/mastery";
import { useSkills } from "./portalData";

/** The subject with more left to learn: what Endless mode is offered in. */
export function useLessKnown(): Section {
  const skills = useSkills();
  const known = (section: Section) => {
    const all = skills[section].flatMap((d) => d.skills);
    return all.filter((s) => s.level >= STRONG_LEVEL).length / Math.max(1, all.length);
  };
  return known("Math") <= known("Reading and Writing") ? "Math" : "Reading and Writing";
}

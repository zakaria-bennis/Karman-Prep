"use client";
// The set to do next in each subject, and Start for any skill: shared by the Library's first screen and the skill
// cards in Rewards, so both offer the same set and begin it the same way.
import type { RealWork } from "@/lib/portal/homework";
import { nextSet, type NextSet } from "@/lib/skills/next-set";
import { SKILLS72 } from "@/lib/skills/ids72";
import { knowOf } from "./knowOf";
import { usePortalData, useSkills } from "./portalData";
import { CIRCLES } from "./play/demo-questions";
import { usePlay } from "./play/usePlay";
import { askForSets, useSetWord } from "./useSetWord";
import { SECTIONS, type Section } from "./skills72";

/** The design page's study plan: one set, in Math. */
const SAMPLE = [
  {
    id: "sample",
    from: 0,
    state: "todo",
    task: { type: "set", skillId: SKILLS72.find((s) => s.name === "Circles and radians")?.id },
  },
] as unknown as RealWork[];

export function useNextSets() {
  const skills = useSkills();
  const data = usePortalData();
  const { layer, play } = usePlay();
  const wordOf = useSetWord();
  const of = (section: Section): NextSet =>
    nextSet(
      section,
      data
        ? { ...knowOf(data), work: data.homework?.work }
        : {
            work: SAMPLE,
            levels: Object.fromEntries(
              skills[section].flatMap((d) => d.skills).map((s) => [s.name, s.level])
            ),
          }
    );
  const next: Record<Section, NextSet> = {
    "Reading and Writing": of("Reading and Writing"),
    Math: of("Math"),
  };
  const start = (skill: { name: string }, from: Element) => {
    if (wordOf(skill.name).out) return askForSets();
    const id = SKILLS72.find((s) => s.name === skill.name)?.id;
    if (!data || !id) return play({ kind: "demo", title: skill.name, questions: CIRCLES }, from);
    // the plan's own set keeps how hard the plan wants it
    const aim = SECTIONS.map((s) => next[s]).find((n) => n.skillId === id)?.aim;
    play({ kind: "set", skillId: id, skill: skill.name, ...(aim ? { aim } : {}) }, from);
  };
  /** `layer` holds the quiz once a set has begun: the page draws it, outside anything that moves. */
  return { next, start, layer };
}

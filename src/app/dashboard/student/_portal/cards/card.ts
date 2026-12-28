// What a skill card is (founder, 2026-12-24): one engraved metal card for each skill, whose metal is the
// skill's level. The pictures and the 3D engine are built by scripts/art/skill-cards into public/skill-cards.
import { RUN_TO_REACH } from "@/lib/play/mastery";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LEVELS } from "../skills72";

const IDS = new Map(SKILLS72.map((s) => [s.name, s.id]));

/** The skill's id by its name: what its card is filed under. Null for a name that is no skill. */
export const cardId = (skill: string): string | null => IDS.get(skill) ?? null;

export const CARD_FILES = "/skill-cards/";
/** The picture of a card, or of the cards' back. */
export const cardPicture = (id: string | null, level: number) =>
  `${CARD_FILES}${id ?? "back"}-${level}.webp`;

/** What earns each metal, in a few words. */
export const EARNED_BY = RUN_TO_REACH.map((run) => (run ? `${run} in a row` : ""));

/** What the card needs next, exactly as the level rule has it (src/lib/play/mastery.ts). */
export function nextMetal(level: number, atRisk = false): string {
  // the next Daily 10 may not ask this skill, and a set can save it too (mastery.ts setMove, dailyMoves)
  if (atRisk)
    return `To keep ${LEVELS[level]}, get it right the next time it is in your Daily 10, or get ${RUN_TO_REACH[level]} right in a row in one set.`;
  if (level >= LEVELS.length - 1)
    return `The top metal. Two misses in a row in the Daily 10 drop it to ${LEVELS[level - 1]}.`;
  return `Get ${RUN_TO_REACH[level + 1]} right in a row in one set for ${LEVELS[level + 1]}.`;
}

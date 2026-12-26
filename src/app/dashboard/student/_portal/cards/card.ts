// What a skill card is (founder, 2026-12-24): one engraved metal card for each skill, whose metal is the
// skill's level. The pictures and the 3D engine are built by scripts/art/skill-cards into public/skill-cards.
import { RUN_TO_REACH } from "@/lib/play/mastery";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LEVELS } from "../skills72";

const IDS = new Map(SKILLS72.map((s) => [s.name, s.id]));

/** Skills whose card is not drawn yet: they show the cards' back in their level's metal, never another
 *  skill's picture. Must be empty before the 79 skills go live. */
export const NOT_DRAWN: ReadonlySet<string> = new Set([
  "rw-notes-example",
  "m-rearranging-formulas",
  "m-writing-lines",
  "m-inequalities-from-words",
  "m-absolute-value",
  "m-exponential-values",
  "m-meaning-nonlinear",
  "m-function-graphs",
  "m-scaling-shapes",
]);

/** The skill's id by its name: what its card is filed under. Null while it has none. */
export function cardId(skill: string): string | null {
  const id = IDS.get(skill);
  return id && !NOT_DRAWN.has(id) ? id : null;
}

export const CARD_FILES = "/skill-cards/";
/** The picture of a card, or of the cards' back for a skill with none. */
export const cardPicture = (id: string | null, level: number) =>
  `${CARD_FILES}${id ?? "back"}-${level}.webp`;

/** What earns each metal, in a few words. */
export const EARNED_BY = RUN_TO_REACH.map((run) => (run ? `${run} in a row` : ""));

/** What the card needs next, exactly as the level rule has it (src/lib/play/mastery.ts). */
export function nextMetal(level: number, atRisk = false): string {
  if (atRisk) return `Get it right in your next Daily 10 to keep ${LEVELS[level]}.`;
  if (level >= LEVELS.length - 1)
    return `The top metal. Two misses in a row in the Daily 10 drop it to ${LEVELS[level - 1]}.`;
  return `Get ${RUN_TO_REACH[level + 1]} right in a row in one set for ${LEVELS[level + 1]}.`;
}

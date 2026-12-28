// How far a domain of skills has come: one count for the Library, its Skills page and the row of domains on top.
import { ringOf } from "@/components/portal-kit/levels";
import { LEVELS, TOP, type Domain, type Skill } from "./skills72";

/** How many skills sit at each level, from Not started to Platinum. */
export const tally = (skills: Skill[]) =>
  LEVELS.map((_, level) => skills.filter((s) => s.level === level).length);

/** How far a domain has climbed, of 1: every skill counts for its level (none 0, Bronze 1, up to Platinum 4).
 *  An average, so a domain of twelve skills compares with one of six. */
export const climb = (d: Domain) =>
  d.skills.reduce((n, sk) => n + sk.level, 0) / (d.skills.length * TOP);

export const far = (d: Domain) => `${Math.round(climb(d) * 100)}%`;

export const platinum = (d: Domain) => `${tally(d.skills)[TOP]} of ${d.skills.length} Platinum`;

/** The ring's paint, its skills cut by level. */
export const ringPaint = (d: Domain) => ringOf(tally(d.skills));

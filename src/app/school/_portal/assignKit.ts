// What the Assign sheet is given, and the few sums it does with it. Pure, so they can be tested.
import { LEVEL_NAMES } from "@/lib/play/mastery";
import type { Level72 } from "@/lib/play/types";
import { classLevel } from "./classLevel";

export interface DomainList {
  id: string;
  label: string;
  math: boolean;
  skills: readonly { id: string; name: string }[];
}

export interface AssignStudent {
  seatId: string;
  name: string;
  /** Their level (0 to 3) on each of the skills, a digit each, in the domains' order. */
  levels: string;
}

export interface AssignClass {
  id: string;
  name: string;
  students: AssignStudent[];
  suggestions: { skillId: string; name: string; why: string }[];
}

export interface AssignKit {
  /** Today in Central time (YYYY-MM-DD). */
  today: string;
  domains: DomainList[];
  classes: AssignClass[];
  /** A few words about full-length tests (the seat's exam limit), or null. */
  examNote: string | null;
  /** The school's last day (YYYY-MM-DD). */
  lastDay: string;
}

/** What a button opens the sheet on; anything left out is the sheet's own first choice. */
export interface AssignStart {
  classId?: string;
  skillId?: string;
  /** Only these students. */
  seatIds?: string[];
}

/** Each skill's place in a student's `levels`. */
export const skillPlaces = (domains: readonly DomainList[]): Map<string, number> =>
  new Map(domains.flatMap((d) => d.skills).map((k, i) => [k.id, i]));

/** The students still learning a skill: Not started or Learning. */
export const stillLearning = (
  students: readonly AssignStudent[],
  place: number | undefined
): AssignStudent[] =>
  place === undefined ? [] : students.filter((s) => Number(s.levels[place] ?? 0) < 2);

/** The level most of these students are at on a skill. */
export function levelOf(students: readonly AssignStudent[], place: number): Level72 {
  const counts = LEVEL_NAMES.map(() => 0);
  for (const s of students) counts[Number(s.levels[place] ?? 0)] += 1;
  return classLevel(counts);
}

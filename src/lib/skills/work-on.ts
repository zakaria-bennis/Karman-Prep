// The one skill of a section to work on when the student did not name one. Pure.
import { SKILLS72 } from "./ids72";

/** What costs the most points first: the last exam's costliest skills, then the plan's focus this week,
 *  then the lowest skill they have begun, then the first one not started. */
export function workOn(
  section: string,
  know: {
    /** The last exam's costliest skills, by id (PortalData.reinforce). */
    costly?: readonly string[];
    /** The study plan's focus this week, by name. */
    focus?: readonly string[];
    /** Each skill's level, by name: 0 not started to 3 Proficient. */
    levels: Readonly<Record<string, number>>;
    /** The skill they are coming from, by id. */
    not?: string;
  }
): (typeof SKILLS72)[number] {
  const here = SKILLS72.filter((s) => s.section === section && s.id !== know.not);
  const level = (name: string) => know.levels[name] ?? 0;
  const begun = here
    .filter((s) => level(s.name) > 0 && level(s.name) < 3)
    .sort((a, b) => level(a.name) - level(b.name))[0];
  return (
    here.find((s) => know.costly?.includes(s.id)) ??
    here.find((s) => know.focus?.includes(s.name)) ??
    begun ??
    here.find((s) => level(s.name) === 0) ??
    here[0]
  );
}

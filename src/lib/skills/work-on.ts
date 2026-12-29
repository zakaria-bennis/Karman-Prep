// The one skill of a section to work on when the student did not name one. Pure.
import { STRONG_LEVEL } from "@/lib/play/mastery";
import type { SKILLS72, Section72 } from "./ids72";
import { inOrder } from "./order";

/** What costs the most points first: the last exam's costliest skills, then the plan's focus this week,
 *  then the lowest skill they have begun and not yet brought to Gold, then the first one not started in the
 *  order they are learned in (order.ts), then the lowest of all (a Gold one short of Platinum). */
export function workOn(
  section: Section72,
  know: {
    /** The last exam's costliest skills, by id (PortalData.reinforce). */
    costly?: readonly string[];
    /** The study plan's focus this week, by name. */
    focus?: readonly string[];
    /** Each skill's level, by name: 0 not started to 4 Platinum. */
    levels: Readonly<Record<string, number>>;
    /** The skill they are coming from, by id. */
    not?: string;
  }
): (typeof SKILLS72)[number] {
  const here = inOrder(section).filter((s) => s.id !== know.not);
  const level = (name: string) => know.levels[name] ?? 0;
  const begun = here
    .filter((s) => level(s.name) > 0 && level(s.name) < STRONG_LEVEL)
    .sort((a, b) => level(a.name) - level(b.name))[0];
  return (
    here.find((s) => know.costly?.includes(s.id)) ??
    here.find((s) => know.focus?.includes(s.name)) ??
    begun ??
    here.find((s) => level(s.name) === 0) ??
    [...here].sort((a, b) => level(a.name) - level(b.name))[0]
  );
}

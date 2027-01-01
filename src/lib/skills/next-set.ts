// The set the Library offers first in each subject (founder, 2026-12-23: "the skills that we recommend are ones
// that are needed to be done in their study plan ... if there is nothing, a skill that is weak"). Pure.
import type { RealWork } from "@/lib/portal/homework";
import type { Aim } from "@/lib/study-plan/engine";
import { skill72, type Section72 } from "./ids72";
import { workOn } from "./work-on";

export interface NextSet {
  skillId: string;
  name: string;
  /** The study plan starts it easier or harder than the skill's level would. */
  aim?: Aim;
  /** The study plan asks for it; otherwise it is where the student has points to gain. */
  planned: boolean;
  /** Nothing of it answered yet: "Needs practice" would say what nobody knows, and its own page says "Not started". */
  fresh?: true;
}

type Know = Parameters<typeof workOn>[1];

/** What is due comes first (today's, then what was missed), then the soonest day ahead. */
const wait = (from: number) => (from > 0 ? 100 + from : -from);

export function nextSet(
  section: Section72,
  {
    work = [],
    tried,
    ...know
  }: Know & {
    work?: readonly RealWork[];
    /** Skills with an answer in them, by name: one practiced and short of Bronze is not "Not started". */
    tried?: readonly string[];
  }
): NextSet {
  const due = work
    .filter(
      (w) =>
        (w.state === "todo" || w.state === "missing") &&
        w.task?.type === "set" &&
        !w.task.locked &&
        skill72(w.task.skillId)?.section === section
    )
    .sort((a, b) => wait(a.from) - wait(b.from))[0]?.task;
  const planned = due && skill72(due.skillId);
  if (planned)
    return {
      skillId: planned.id,
      name: planned.name,
      ...(due.aim ? { aim: due.aim } : {}),
      planned: true,
    };
  const weak = workOn(section, know);
  return {
    skillId: weak.id,
    name: weak.name,
    planned: false,
    ...((know.levels[weak.name] ?? 0) === 0 && !tried?.includes(weak.name)
      ? { fresh: true as const }
      : {}),
  };
}

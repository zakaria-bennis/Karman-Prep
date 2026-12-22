// The study plan on the student's home (founder, 2026-12-21: after the level check a student "lands
// on a home page with the study plan" and can start following it). It is the same plan the level
// check ended in (components/quiz-flows/level-check-plan.ts), built again from where the student
// stands now: their SAT date, the hours and days kept with the account (lib/portal/study-choice.ts)
// and each skill's level. So a skill that reaches Proficient drops out, and the next one takes its
// place. Pure.
import {
  buildPlan,
  dateOf,
  type KnownSkill,
  type PlanDay,
} from "@/components/quiz-flows/level-check-plan";
import type { StudyChoice } from "@/lib/portal/study-choice";
import { SKILLS72 } from "@/lib/skills/ids72";
import type { SkillFacts } from "./skills72";

/** What the plan needs to know of each skill, from the portal's levels: a skill being learned is
 *  taken before one never started, and one already understood comes after both. */
export function knownFrom(facts: SkillFacts): KnownSkill[] {
  return SKILLS72.map((x) => {
    const level = facts[x.name]?.level ?? 0;
    if (level === 1) return { id: x.id, level, right: 0, total: 1 };
    if (level >= 2) return { id: x.id, level, right: 1, total: 1 };
    return { id: x.id, level };
  });
}

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The plan's next day with work on it: today, when today is a study day, otherwise the next one.
 *  Null when the student has no plan (they have not finished the level check's plan). */
export function nextPlanDay(input: {
  choice: StudyChoice | null;
  facts: SkillFacts;
  testDate: string | null;
  now: Date;
}): { day: PlanDay; today: boolean; when: string } | null {
  if (!input.choice) return null;
  const now = input.now;
  // the plan starts the day after `today`: built from yesterday, its first day is today
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const plan = buildPlan({
    known: knownFrom(input.facts),
    today: yesterday,
    satDate: input.testDate,
    hours: input.choice.hours,
    studyDays: input.choice.days,
  });
  const day = plan.weeks
    .flatMap((w) => w.days)
    .find((d) => d.kind !== "rest" && d.kind !== "sat" && d.day >= key(now));
  if (!day) return null;
  const today = day.day === key(now);
  const when = today ? "Today" : dateOf(day.day).toLocaleDateString("en-US", { weekday: "long" });
  return { day, today, when };
}

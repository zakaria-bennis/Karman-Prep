// Homework after a session (founder, 2026-11-30: "homework can be auto-assigned and recommended"):
// practice what was just taught first, then what is still weak, then what cost the most on the last
// exam. Skills already set and still open are left out, and only the 72 skills can be set. Pure, so
// it is unit-tested (homework-rec.test.ts).
import { SKILLS72 } from "@/lib/skills/ids72";

const KNOWN = new Set(SKILLS72.map((s) => s.name));

/** The most a session recommends: one hour's homework. */
export const REC_MAX = 3;

export interface Recommended {
  skill: string;
  why: "Taught today" | "Still missing it" | "Cost points on the exam";
}

export function recommendHomework(input: {
  covered: readonly string[];
  missed: readonly { skill: string }[];
  costly: readonly { name: string }[];
  /** Titles of homework already set and not done (a skill's homework is titled with its name). */
  open: readonly string[];
}): Recommended[] {
  const out: Recommended[] = [];
  const take = (skill: string, why: Recommended["why"]) => {
    if (
      out.length < REC_MAX &&
      KNOWN.has(skill) &&
      !input.open.includes(skill) &&
      !out.some((r) => r.skill === skill)
    )
      out.push({ skill, why });
  };
  input.covered.forEach((s) => take(s, "Taught today"));
  input.missed.forEach((m) => take(m.skill, "Still missing it"));
  input.costly.forEach((c) => take(c.name, "Cost points on the exam"));
  return out;
}

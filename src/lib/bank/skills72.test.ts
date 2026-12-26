import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  reachableCounts,
  skill72IdOfName,
  skillNamesByQuestion,
  type Skill72Reach,
} from "./skills72";

describe("bank Library skill tags", () => {
  it("maps every Library name to its ID and back", () => {
    for (const s of SKILLS72) expect(skill72IdOfName(s.name)).toBe(s.id);
    expect(skill72IdOfName("Not a skill")).toBeNull();
  });

  const rows: Skill72Reach[] = [
    { skill_id: "m-circles", level: 3, generated: false, practice_plan: true, questions: 10 },
    { skill_id: "m-circles", level: 7, generated: false, practice_plan: false, questions: 4 },
    { skill_id: "m-circles", level: 2, generated: true, practice_plan: false, questions: 500 },
    { skill_id: "m-circles", level: 5, generated: false, practice_plan: false, questions: 6 },
    { skill_id: "rw-main-idea", level: 6, generated: false, practice_plan: true, questions: 7 },
    { skill_id: "m-bogus", level: 1, generated: false, practice_plan: true, questions: 99 },
  ];

  // the view counts only what the gate allows (public.servable): a generated row here is a graded one
  // the admin has shown, so it counts like any other
  it("counts what a Pro student can reach", () => {
    const counts = reachableCounts(rows, { practiceSet: false, maxLevel: 7 });
    expect(counts.get("Circles and radians")).toBe(520);
    expect(counts.get("Central ideas")).toBe(7);
    expect(counts.size).toBe(2);
  });

  it("keeps a Practice student to the Practice set and levels 1 to 6", () => {
    const counts = reachableCounts(rows, { practiceSet: true, maxLevel: 6 });
    expect(counts.get("Circles and radians")).toBe(10);
    expect(counts.get("Central ideas")).toBe(7);
  });

  it("names the skill of each tagged question", () => {
    const names = skillNamesByQuestion([
      { question_id: "q1", skill_id: "m-radians" },
      { question_id: "q2", skill_id: "nope" },
    ]);
    expect(names.get("q1")).toBe("Circles and radians");
    expect(names.has("q2")).toBe(false);
  });
});

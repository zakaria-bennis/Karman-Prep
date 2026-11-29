import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  reachableCounts,
  skill72IdOfName,
  skillNamesByQuestion,
  type Skill72Reach,
} from "./skills72";

describe("bank 72-skill tags", () => {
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

  it("counts only what a Pro student can reach while generated questions are hidden", () => {
    const counts = reachableCounts(rows, { hideGenerated: true, practiceSet: false, maxLevel: 7 });
    expect(counts.get("Circle theorems")).toBe(20);
    expect(counts.get("Central ideas")).toBe(7);
    expect(counts.size).toBe(2);
  });

  it("keeps a Practice student to the Practice set and levels 1 to 6", () => {
    const counts = reachableCounts(rows, { hideGenerated: true, practiceSet: true, maxLevel: 6 });
    expect(counts.get("Circle theorems")).toBe(10);
    expect(counts.get("Central ideas")).toBe(7);
  });

  it("counts generated questions once the switch shows them", () => {
    const counts = reachableCounts(rows, { hideGenerated: false, practiceSet: false, maxLevel: 7 });
    expect(counts.get("Circle theorems")).toBe(520);
  });

  it("names the skill of each tagged question", () => {
    const names = skillNamesByQuestion([
      { question_id: "q1", skill_id: "m-radians" },
      { question_id: "q2", skill_id: "nope" },
    ]);
    expect(names.get("q1")).toBe("Radians");
    expect(names.has("q2")).toBe(false);
  });
});

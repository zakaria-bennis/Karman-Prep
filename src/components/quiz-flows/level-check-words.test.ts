import { describe, expect, it } from "vitest";
import {
  LEVEL_CHECK_WORDS,
  costliest,
  countsLine,
  foxSays,
  goalLine,
  offerText,
  parentMessage,
  testedSkills,
} from "./level-check-words";

const skill = (skillId: string, right: number, total: number, to = 1) =>
  ({ skillId, label: `Family: ${skillId}`, from: 0, to, right, total }) as never;

describe("the level check's result", () => {
  it("says how far the estimate is from the goal", () => {
    expect(goalLine(1280, 1450)).toBe("You're 170 points from your 1450.");
    expect(goalLine(1320, 1300)).toContain("already past your 1300");
  });

  it("says nothing about a goal that was never given or is not a score", () => {
    expect(goalLine(1010, null)).toBeNull();
    expect(goalLine(1010, 90)).toBeNull();
    expect(goalLine(1010, 2000)).toBeNull();
  });

  it("names the most missed skills first and never one with nothing missed", () => {
    const got = costliest([skill("a", 1, 1), skill("b", 0, 2), skill("c", 0, 1), skill("d", 1, 3)]);
    expect(got.map((k) => k.skillId)).toEqual(["b", "d", "c"]);
  });

  it("names skills as the Library does, and an older run by the skill's family", () => {
    const now = testedSkills({
      skills: [],
      tested72: [{ id: "rw-main-idea", right: 0, total: 1 }],
    });
    expect(now.rows[0].label).toBe("Central ideas");
    const old = testedSkills({ skills: [skill("x", 0, 1)] });
    expect(old.rows[0].label).toBe("Family");
    expect(foxSays([skill("b", 0, 2), skill("c", 0, 1)])[0]).toContain(
      "Start with Family: b and Family: c."
    );
    expect(foxSays([])[0]).toContain("missed almost nothing");
  });

  it("says what the trial opens from their own plan", () => {
    expect(offerText({ days: 42, exams: 5 })).toContain(
      "all 42 study days and 5 full\u2011length exams"
    );
    expect(offerText(null)).toContain("every question");
  });

  it("counts a section's right and missed answers", () => {
    expect(countsLine(9, 12)).toBe("9 right, 3 missed");
    expect(countsLine(10, 10)).toBe("All 10 right");
  });

  it("has no period in the offer's title", () => {
    expect(LEVEL_CHECK_WORDS.offerTitle).not.toContain(".");
  });

  it("writes the parent a message with the score and no name", () => {
    expect(parentMessage(1010)).toContain("my estimated score is 1010");
    expect(parentMessage(null)).not.toContain("score is");
  });
});

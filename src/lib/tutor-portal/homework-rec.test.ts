import { describe, expect, it } from "vitest";
import {
  CANDIDATES_MAX,
  REC_MAX,
  choosePicks,
  homeworkCandidates,
  keptPicks,
  roomFor,
} from "./homework-rec";

const answers = (skill: string, right: number, wrong: number, seconds: number | null = 60) => [
  ...Array.from({ length: right }, () => ({ skill, right: true, seconds })),
  ...Array.from({ length: wrong }, () => ({ skill, right: false, seconds })),
];

describe("homeworkCandidates", () => {
  it("puts what was taught and still missed first, then this week's weakest, then taught", () => {
    const c = homeworkCandidates({
      taught: ["Linear functions", "Central ideas"],
      week: [...answers("Linear functions", 3, 5), ...answers("Supporting details", 1, 4)],
      costly: [],
      open: [],
    });
    expect(c).toEqual([
      { skill: "Linear functions", why: "Just taught; 3 of 8 right this week" },
      { skill: "Supporting details", why: "1 of 5 right this week" },
      { skill: "Central ideas", why: "Just taught" },
    ]);
  });

  it("needs three answers and under 70% right to call a skill weak", () => {
    const c = homeworkCandidates({
      taught: [],
      week: [...answers("Central ideas", 0, 2), ...answers("Supporting details", 7, 3)],
      costly: [],
      open: [],
    });
    expect(c).toEqual([]);
  });

  it("adds skills that ran slow against the SAT's pace, then the exam's costliest", () => {
    const c = homeworkCandidates({
      taught: [],
      week: answers("Linear functions", 3, 0, 150),
      costly: [{ name: "Central ideas", points: 30 }],
      open: [],
    });
    expect(c).toEqual([
      { skill: "Linear functions", why: "Slow this week: 2 min 30 s a question" },
      { skill: "Central ideas", why: "Cost 30 points on the last exam" },
    ]);
  });

  it("never sets a skill twice, one with open homework, or one outside the list", () => {
    const c = homeworkCandidates({
      taught: ["Linear functions", "Made up skill", "Central ideas"],
      week: answers("Central ideas", 0, 4),
      costly: [{ name: "Central ideas", points: 20 }],
      open: ["Linear functions"],
    });
    expect(c.map((p) => p.skill)).toEqual(["Central ideas"]);
  });

  it(`keeps at most ${CANDIDATES_MAX} candidates`, () => {
    const names = [
      "Central ideas",
      "Supporting details",
      "Linear functions",
      "Systems of linear equations",
      "Graphs of linear equations",
      "Parallel and perpendicular lines",
      "Textual evidence: quotations",
    ];
    expect(homeworkCandidates({ taught: names, week: [], costly: [], open: [] })).toHaveLength(
      CANDIDATES_MAX
    );
  });
});

describe("choosePicks", () => {
  const c = ["a", "b", "c", "d", "e"].map((skill) => ({ skill, why: "x" }));

  it(`sets ${REC_MAX} at most, one fewer for each overdue set, never none`, () => {
    expect(choosePicks(c, 0)).toHaveLength(REC_MAX);
    expect(choosePicks(c, 1)).toHaveLength(2);
    expect(roomFor(5)).toBe(1);
  });

  it("takes a model's choice only among the candidates, and ignores anything else", () => {
    expect(choosePicks(c, 0, [4, 1]).map((p) => p.skill)).toEqual(["e", "b"]);
    expect(choosePicks(c, 0, [9, -1, 1.5]).map((p) => p.skill)).toEqual(["a", "b", "c"]);
    expect(choosePicks(c, 0, [2, 2]).map((p) => p.skill)).toEqual(["c"]);
  });
});

describe("a draft kept earlier", () => {
  const list = ["A", "B", "C"].map((skill) => ({ skill, why: "x" }));

  it("keeps every one the tutor ticked, even past the room overdue homework leaves", () => {
    expect(keptPicks(list, ["C", "A", "B"]).map((p) => p.skill)).toEqual(["C", "A", "B"]);
  });

  it("ticks nothing back for a tutor who took them all off, or for one already set", () => {
    expect(keptPicks(list, [])).toEqual([]);
    expect(keptPicks(list, ["Set since", "B"]).map((p) => p.skill)).toEqual(["B"]);
  });
});

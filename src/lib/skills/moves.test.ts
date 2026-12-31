import { describe, expect, it } from "vitest";
import { improvedOn, proficientEachDay, raised, raisedLately, type MoveRun } from "./moves";

const set = (day: string, skillId: string, from: number, to: number): MoveRun => ({
  completed_at: `${day}T18:00:00Z`,
  level: { skillId, from, to },
  moves: null,
});
const TODAY = "2026-12-22";
const runs: MoveRun[] = [
  set("2026-12-18", "m-circles", 3, 4),
  // a Daily 10 took it down, a set brought it back
  {
    completed_at: "2026-12-19T18:00:00Z",
    level: null,
    moves: [
      { skillId: "m-circles", from: 4, to: 3 },
      { skillId: "rw-main-idea", from: 1, to: 2 },
    ],
  },
  set("2026-12-21", "m-circles", 3, 4),
  // a set that moved nothing, and one before moves were saved
  set("2026-12-21", "rw-main-idea", 2, 2),
  { completed_at: "2026-12-20T18:00:00Z", level: null, moves: null },
];

describe("when a skill became Platinum", () => {
  it("takes the last time it did, and only while it still is", () => {
    const circles = raised(runs, () => 4);
    expect(circles).toEqual([{ name: "Circles and radians", day: "2026-12-21" }]);
    expect(raised(runs, () => 3)).toEqual([]);
  });

  it("walks today's count back through the moves", () => {
    expect(proficientEachDay(runs, 5, TODAY, 6)).toEqual([4, 5, 4, 4, 5, 5]);
    expect(proficientEachDay([], 5, TODAY, 3)).toEqual([5, 5, 5]);
    // moves that say more than the count allows never go below none
    expect(proficientEachDay(runs, 0, TODAY, 3)).toEqual([0, 0, 0]);
  });

  it("counts the skills that ended a day higher, whatever the level, and not one that went back", () => {
    expect(improvedOn(runs, "2026-12-19")).toBe(1);
    expect(improvedOn(runs, "2026-12-21")).toBe(1);
    expect(improvedOn(runs, "2026-12-20")).toBe(0);
    // just before midnight in Los Angeles is the next day on Central
    const late = [
      { ...set("2026-12-22", "m-circles", 1, 2), completed_at: "2026-12-22T07:30:00Z" },
    ];
    expect(improvedOn(late, "2026-12-21", "America/Los_Angeles")).toBe(1);
    expect(improvedOn(late, "2026-12-22")).toBe(1);
    const back = [...runs, set("2026-12-21", "m-circles", 4, 3)];
    expect(improvedOn(back, "2026-12-21")).toBe(0);
  });

  it("counts the last week as seven days, today one of them", () => {
    const list = [
      { name: "A", day: "2026-12-22" },
      { name: "B", day: "2026-12-16" },
      { name: "C", day: "2026-12-15" },
    ];
    expect(raisedLately(list, TODAY, 7).map((r) => r.name)).toEqual(["A", "B"]);
  });
});

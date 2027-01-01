import { describe, expect, it } from "vitest";
import type { RosterStudent } from "@/lib/school/roster";
import { boardNames, testBoard } from "./board-rows";

const student = (seatId: string, exams: RosterStudent["exams"]) =>
  ({ seatId, name: seatId, exams }) as unknown as RosterStudent;

describe("the test-day board", () => {
  it("puts each student where they are on a test assigned at a time", () => {
    const since = "2026-11-27T10:00:00Z";
    const rows = testBoard(
      [
        student("a", [{ startedAt: "2026-11-28T09:00:00Z", completedAt: "2026-11-28T12:00:00Z" }]),
        student("b", [{ startedAt: "2026-11-29T09:00:00Z", completedAt: null }]),
        // an exam from before the assignment does not count
        student("c", [{ startedAt: "2026-11-01T09:00:00Z", completedAt: "2026-11-01T12:00:00Z" }]),
      ],
      since,
      new Date("2026-11-29T10:00:00Z")
    );
    expect(rows.map((r) => [r.seatId, r.state])).toEqual([
      ["a", "done"],
      ["b", "going"],
      ["c", "waiting"],
    ]);
  });

  it("a test left open past its longest time is not one somebody is working on", () => {
    const rows = (now: string) =>
      testBoard(
        [student("a", [{ startedAt: "2026-11-29T09:00:00Z", completedAt: null }])],
        "2026-11-27T10:00:00Z",
        new Date(now)
      )[0];
    // double time: 268 minutes and the break
    expect(rows("2026-11-29T13:30:00Z")).toMatchObject({ state: "going" });
    expect(rows("2026-12-03T09:20:00Z")).toMatchObject({ state: "stopped", at: null });
  });
});

describe("a test begun before it was assigned", () => {
  const since = "2026-11-27T10:00:00Z";
  const state = (startedAt: string, completedAt: string | null, now = "2026-11-27T11:00:00Z") =>
    testBoard([student("a", [{ startedAt, completedAt }])], since, new Date(now))[0].state;
  it("is done once finished, as the homework page counts it", () =>
    expect(state("2026-11-26T09:00:00Z", "2026-11-27T12:00:00Z")).toBe("done"));
  it("is being worked on while it is open", () =>
    expect(state("2026-11-27T09:00:00Z", null)).toBe("going"));
  it("is not this work once its time ran out", () =>
    expect(state("2026-11-27T09:00:00Z", null, "2026-11-28T09:00:00Z")).toBe("waiting"));
  it("is not this work when it was left open days before", () =>
    expect(state("2026-11-20T09:00:00Z", null)).toBe("waiting"));
});

describe("names on the board", () => {
  it("are first names, with an initial where two share one", () => {
    expect(boardNames(["Amara Osei", "Leo Park", "Leo Santos", "Cher"])).toEqual([
      "Amara",
      "Leo P.",
      "Leo S.",
      "Cher",
    ]);
  });

  it('takes more of the last name when one letter is not enough, and never shows half a "New student"', () => {
    expect(boardNames(["Kevin Park", "Kevin Price", "New student 1", "New student 2"])).toEqual([
      "Kevin Pa.",
      "Kevin Pr.",
      "New student 1",
      "New student 2",
    ]);
    expect(boardNames(["Kevin Park 1", "Kevin Park 2"])).toEqual(["Kevin Park 1", "Kevin Park 2"]);
    expect(boardNames(["Ana Li", "Ana Lin"])).toEqual(["Ana Li", "Ana Lin"]);
  });
});

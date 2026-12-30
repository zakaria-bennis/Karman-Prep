import { describe, expect, it } from "vitest";
import {
  chooseOffer,
  dueDays,
  finishedSat,
  hasHomework,
  itemsOf,
  onRow,
  stateOf,
  type HomeworkFacts,
} from "./homework-list";

const ZONE = "America/Chicago";
// 9 PM on Wednesday, December 30 in Chicago; already the 31st in Athens
const NOW = Date.parse("2026-12-31T03:00:00Z");
const row = (over: Partial<HomeworkFacts> = {}): HomeworkFacts => ({
  id: "h",
  title: "Verb tense",
  dueOn: "2027-01-02",
  doneAt: null,
  score: null,
  answered: 0,
  of: 8,
  mine: true,
  ...over,
});

describe("where homework stands", () => {
  it("is by the student's own day, not the tutor's", () => {
    const due = row({ dueOn: "2026-12-30" });
    expect(stateOf(due, ZONE, NOW)).toBe("assigned");
    expect(stateOf(due, "Europe/Athens", NOW)).toBe("incomplete");
  });

  it("is late when it was turned in after its day, and done on the day itself", () => {
    const doneAt = "2026-12-30T04:30:00Z"; // still the 29th in Chicago
    expect(stateOf(row({ dueOn: "2026-12-29", doneAt }), ZONE, NOW)).toBe("done");
    expect(stateOf(row({ dueOn: "2026-12-28", doneAt }), ZONE, NOW)).toBe("late");
  });

  it("is started once something is answered, until its day has passed", () => {
    expect(stateOf(row({ answered: 3 }), ZONE, NOW)).toBe("started");
    expect(stateOf(row({ answered: 3, dueOn: "2026-12-29" }), ZONE, NOW)).toBe("incomplete");
  });
});

describe("one student's homework", () => {
  it("puts what is incomplete first and what is turned in last, and drops what is a week old", () => {
    const items = itemsOf(
      [
        row({ id: "old", dueOn: "2026-12-10", doneAt: "2026-12-09T12:00:00Z", score: "8/8" }),
        row({ id: "done", dueOn: "2026-12-29", doneAt: "2026-12-28T12:00:00Z", score: "7/8" }),
        row({ id: "next" }),
        row({ id: "missed", dueOn: "2026-11-01", answered: 4 }),
      ],
      ZONE,
      NOW
    );
    expect(items.map((x) => [x.id, x.state, x.score, x.progress])).toEqual([
      ["missed", "incomplete", null, "4 of 8 done"],
      ["next", "assigned", null, "0 of 8 done"],
      ["done", "done", "7/8", "0 of 8 done"],
    ]);
    // turned in: it cannot be taken back
    expect(items.map((x) => x.mine)).toEqual([true, true, false]);
  });

  it("holds three on a row, and never hides one that is open", () => {
    const of = (n: number, doneAt: string | null) =>
      itemsOf(
        Array.from({ length: n }, (_, i) => row({ id: `${i}`, dueOn: "2026-12-31", doneAt })),
        ZONE,
        NOW
      );
    expect(onRow(of(5, "2026-12-30T12:00:00Z"))).toHaveLength(3);
    expect(onRow(of(5, null))).toHaveLength(5);
  });
});

describe("who has no homework", () => {
  it("is anyone with nothing open and nothing turned in ahead of its day", () => {
    const today = "2026-12-30";
    expect(hasHomework([], today)).toBe(false);
    expect(hasHomework([{ dueOn: "2026-12-29", done: true }], today)).toBe(false);
    expect(hasHomework([{ dueOn: "2026-12-31", done: true }], today)).toBe(true);
    expect(hasHomework([{ dueOn: "2026-12-01", done: false }], today)).toBe(true);
  });

  it("leaves out who has taken the SAT, unless they go on", () => {
    const s = { testDate: "2026-12-05", nextAt: null, lastActive: "2026-12-04T12:00:00Z" };
    expect(finishedSat(s, ZONE, NOW)).toBe(true);
    expect(finishedSat({ ...s, lastActive: "2026-12-20T12:00:00Z" }, ZONE, NOW)).toBe(false);
    expect(finishedSat({ ...s, nextAt: "2027-01-02T12:00:00Z" }, ZONE, NOW)).toBe(false);
    expect(finishedSat({ ...s, testDate: "2027-03-13" }, ZONE, NOW)).toBe(false);
    expect(finishedSat({ ...s, testDate: null }, ZONE, NOW)).toBe(false);
  });
});

describe("what is chosen", () => {
  const [A, B, C, D] = [
    "rw-main-idea",
    "m-percentages",
    "rw-transitions-contrast",
    "m-graphs-of-lines",
  ];
  const ids = (x: { id: string }[]) => x.map((s) => s.id);

  it("starts with what was taught, first what the plan names too, then the plan's own, three at most", () => {
    expect(ids(chooseOffer({ taught: [A, B], plan: [C, B, D] }))).toEqual([B, A, C]);
  });

  it("uses one source when the other is missing, and nothing when both are", () => {
    expect(ids(chooseOffer({ taught: [], plan: [C, B, D] }))).toEqual([C, B]);
    expect(ids(chooseOffer({ taught: [A], plan: [] }))).toEqual([A]);
    expect(chooseOffer({ taught: [], plan: [] })).toEqual([]);
  });
});

describe("when it is due", () => {
  it("is spread up to the next session, or a week, and never today", () => {
    expect(dueDays(3, "2027-01-05T18:00:00Z", ZONE, NOW)).toEqual([
      "2027-01-01",
      "2027-01-03",
      "2027-01-05",
    ]);
    expect(dueDays(2, null, ZONE, NOW)).toEqual(["2027-01-03", "2027-01-06"]);
    expect(dueDays(2, "2026-12-31T18:00:00Z", ZONE, NOW)).toEqual(["2026-12-31", "2026-12-31"]);
    // a session later today, or a month out: a week from now
    expect(dueDays(1, "2026-12-31T04:00:00Z", ZONE, NOW)).toEqual(["2027-01-06"]);
    expect(dueDays(1, "2027-02-05T04:00:00Z", ZONE, NOW)).toEqual(["2027-01-06"]);
  });
});

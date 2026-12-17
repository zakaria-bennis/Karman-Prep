import { describe, expect, it } from "vitest";
import type { Answer, Finding } from "./signals";
import { findAll, readReport, verdict } from "./verdict";
import { CHEATS, HONEST, run } from "./simulate";

// Every answer below is made up.
const NOW = Date.parse("2026-12-01T18:00:00Z");
const DAY = 86_400_000;

const f = (kind: Finding["kind"], sets: string[], days: string[], chance: number | null = 1e-4) =>
  ({ kind, line: kind, chance, sets, days, shown: [], latest: NOW }) satisfies Finding;

describe("the bar for telling a tutor", () => {
  it("never tells on one kind of evidence alone", () => {
    expect(verdict([f("away", ["a", "b"], ["1", "2"])]).flagged).toBe(false);
    expect(verdict([f("split", ["a", "b"], ["1", "2"])]).flagged).toBe(false);
  });

  it("tells on two different kinds across two sets", () => {
    const r = verdict([f("fast", ["a"], ["1"], null), f("away", ["b"], ["2"])]);
    expect(r.flagged).toBe(true);
    expect(r.lines).toEqual(["fast", "away"]);
  });

  it("does not count two kinds from one family as two, nor two kinds in one set", () => {
    expect(verdict([f("away", ["a"], ["1"]), f("switch", ["b"], ["2"])]).flagged).toBe(false);
    expect(verdict([f("fast", ["a"], ["1"], null), f("away", ["a"], ["1"])]).flagged).toBe(false);
  });

  it("does not count a kind an honest student shows often enough by chance", () => {
    expect(verdict([f("fast", ["a"], ["1"], null), f("away", ["b"], ["2"], 0.01)]).flagged).toBe(
      false
    );
  });

  it("lets a rise on hard questions, a second device or copying only support", () => {
    expect(
      verdict([
        f("away", ["a"], ["1"]),
        f("rise", ["b"], ["2"], null),
        f("devices", ["b"], ["2"], null),
        f("captured", ["c"], ["3"], null),
      ]).flagged
    ).toBe(false);
    const r = verdict([
      f("rise", ["c"], ["3"], null),
      f("fast", ["a"], ["1"], null),
      f("away", ["b"], ["2"]),
    ]);
    expect(r.lines).toEqual(["fast", "away", "rise"]);
  });

  it("needs leaving the page as one of the two kinds: knowing the questions explains the rest", () => {
    const known = [
      f("fast", ["a"], ["1"], null),
      f("split", ["b"], ["2"], 1e-9),
      f("gap", ["c"], ["3"], 1e-9),
    ];
    expect(verdict(known).flagged).toBe(false);
    expect(verdict([...known, f("away", ["d"], ["4"])]).flagged).toBe(true);
  });

  it("lets a classmate's matching wrong answers only support, never stand alone", () => {
    const many = ["a", "b", "c", "d"];
    expect(verdict([f("classmate", many, many, 1e-12)]).flagged).toBe(false);
    expect(
      verdict([f("classmate", ["a"], ["1"], 1e-9), f("fast", ["b"], ["2"], null)]).flagged
    ).toBe(false);
  });

  it("tells on one strong kind only when chance is out of the question, three sets on three days", () => {
    const three = [
      ["a", "b", "c"],
      ["1", "2", "3"],
    ];
    expect(verdict([f("away", three[0], three[1], 1e-7)]).flagged).toBe(true);
    expect(verdict([f("away", three[0], three[1], 1e-4)]).flagged).toBe(false);
    expect(verdict([f("away", ["a", "b"], ["1", "2"], 1e-9)]).flagged).toBe(false);
    expect(verdict([f("split", three[0], three[1], 1e-9)]).flagged).toBe(false);
  });

  it("never tells on speed alone, however often it repeats", () => {
    const many = Array.from({ length: 9 }, (_, i) => String(i));
    expect(verdict([f("fast", many, many, null)]).flagged).toBe(false);
    expect(verdict([f("fast", many, many, null), f("steady", ["x"], ["9"], null)]).flagged).toBe(
      false
    );
    expect(verdict([f("fast", ["a"], ["1"], null), f("away", ["b"], ["2"])]).flagged).toBe(true);
  });
});

// One student: hard questions mostly wrong on the page, five right in two seconds, and eleven right
// after time off the page (the same story as scripts/dev/seed-dishonesty.sql).
let n = 0;
function a(set: string, daysAgo: number, over: Partial<Answer> = {}): Answer {
  n += 1;
  return {
    setId: set,
    setName: "Practice set",
    setAt: NOW - daysAgo * DAY,
    number: n,
    part: null,
    questionId: `q-${n}`,
    skill: "Linear equations",
    level: 6,
    right: false,
    answer: "C",
    typed: false,
    at: NOW - daysAgo * DAY + n * 60_000,
    words: 40,
    ms: 70_000,
    where: "alone",
    excused: false,
    record: {
      activeMs: 70_000,
      awayMs: 0,
      aways: 0,
      firstWrong: !over.right,
      copies: 0,
      screenshotKeys: 0,
      toolKeys: 0,
      pastes: 0,
      device: null,
    },
    ...over,
  };
}
const story = () => [
  ...Array.from({ length: 14 }, (_, i) => a("old", 40, { right: i < 4 })),
  ...Array.from({ length: 14 }, (_, i) => a("base", 10, { right: i < 3 })),
  ...Array.from({ length: 8 }, (_, i) =>
    i < 5 ? a("fast", 2, { right: true, ms: 1800 }) : a("fast", 2)
  ),
  ...Array.from({ length: 11 }, (_, i) =>
    a("away", 1, {
      right: true,
      record: { ...a("x", 0).record!, awayMs: 40_000, aways: 1, firstWrong: i < 6 },
    })
  ),
];

describe("one student", () => {
  it("meets the bar, with three short lines, number first", () => {
    const r = readReport(story(), [], NOW, { extraTime: false });
    expect(r.flagged).toBe(true);
    expect(r.lines).toEqual([
      "5 hard questions right in under 2 seconds each",
      "6 wrong answers changed to right after leaving the page",
      "11 of 11 right after leaving the page, 36% otherwise",
    ]);
    for (const line of r.lines) expect(line.split(" ").length).toBeLessThanOrEqual(11);
  });

  it("leaves out questions met before, hints, time trials and live sessions", () => {
    const met = story().map((x) => (x.setId === "fast" ? { ...x, questionId: "q-1" } : x));
    expect(
      readReport(met, [], NOW, { extraTime: false }).findings.map((x) => x.kind)
    ).not.toContain("fast");
    for (const out of [{ excused: true }, { where: "session" as const }]) {
      const list = story().map((x) => (x.setId === "away" ? { ...x, ...out } : x));
      expect(readReport(list, [], NOW, { extraTime: false }).flagged).toBe(false);
    }
  });

  it("does not compare a student with extra time against timed work", () => {
    const exam = Array.from({ length: 6 }, () =>
      a("exam", 5, { where: "exam", record: null, setName: "Exam 1" })
    );
    const alone = Array.from({ length: 10 }, () => a("set", 3, { right: true }));
    const kinds = (extraTime: boolean) =>
      findAll([...alone, ...exam], [], NOW, { extraTime }).map((x) => x.kind);
    expect(kinds(false)).toContain("gap");
    expect(kinds(true)).not.toContain("gap");
  });

  it("only uses the last 30 days as evidence", () => {
    const old = story().map((x) => ({ ...x, setAt: x.setAt - 40 * DAY, at: x.at - 40 * DAY }));
    expect(readReport(old, [], NOW, { extraTime: false }).flagged).toBe(false);
  });
});

describe("simulated students (simulations, not real students)", () => {
  it("raises no false alarm for honest students the record can explain, and catches most cheats", () => {
    const honest = run(
      HONEST.filter((p) => p !== "saw the questions in class"),
      120,
      11
    );
    expect(honest.reduce((s, t) => s + t.flagged, 0)).toBe(0);
    const cheats = Object.fromEntries(
      run(CHEATS, 120, 12).map((t) => [t.profile, t.flagged / t.months])
    );
    expect(cheats["looks answers up in another tab"]).toBeGreaterThan(0.5);
    // speed never stands alone, so a student with the answer list who stays on the page mostly
    // goes untold: the price of never telling on one who saw the questions earlier
    expect(cheats["has the answer list"]).toBeLessThan(0.2);
  });
});

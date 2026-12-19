import { describe, expect, it } from "vitest";
import { rankDailySkills, selectDailyQuestionId, challengeDayKey } from "./selection";

const skills = [
  { id: "ma-a", subject: "math" as const, domainId: "ma-one" },
  { id: "ma-b", subject: "math" as const, domainId: "ma-one" },
  { id: "ma-c", subject: "math" as const, domainId: "ma-two" },
  { id: "rw-a", subject: "reading" as const, domainId: "rw-one" },
];
// the real shape of Reading and Writing: 12 of its 20 skills are grammar
const rw = [
  ...Array.from({ length: 3 }, (_, i) => ({ id: `info-${i}`, domainId: "info" })),
  ...Array.from({ length: 3 }, (_, i) => ({ id: `craft-${i}`, domainId: "craft" })),
  ...Array.from({ length: 2 }, (_, i) => ({ id: `expression-${i}`, domainId: "expression" })),
  ...Array.from({ length: 12 }, (_, i) => ({ id: `grammar-${i}`, domainId: "grammar" })),
].map((skill) => ({ ...skill, subject: "reading" as const }));
const dayAfter = (start: string, days: number) =>
  new Date(Date.parse(`${start}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const ids = Array.from({ length: 50 }, (_, index) => `q-${index}`);

describe("daily challenge selection", () => {
  it("turns over at midnight Central, not at 6 pm when the UTC date changes", () => {
    // 5:25 pm and 7:04 pm Central on the same winter day: one challenge day
    expect(challengeDayKey(new Date("2026-12-18T23:25:00Z"))).toBe("2026-12-18");
    expect(challengeDayKey(new Date("2026-12-19T01:04:00Z"))).toBe("2026-12-18");
    expect(challengeDayKey(new Date("2026-12-19T05:59:59Z"))).toBe("2026-12-18");
    expect(challengeDayKey(new Date("2026-12-19T06:00:00Z"))).toBe("2026-12-19");
    // in summer Central is five hours behind UTC
    expect(challengeDayKey(new Date("2026-07-02T04:59:59Z"))).toBe("2026-07-01");
    expect(challengeDayKey(new Date("2026-07-02T05:00:00Z"))).toBe("2026-07-02");
  });

  it("gives every domain the lead once in each round of days, however many skills it has", () => {
    const lead = (day: string) => rankDailySkills(rw, "reading", day)[0].split("-")[0];
    const counts: Record<string, number> = {};
    // 2026-01-03 is day 20456 since 1970, the first day of a round of four
    for (let d = 0; d < 400; d++) {
      const domain = lead(dayAfter("2026-01-03", d));
      counts[domain] = (counts[domain] ?? 0) + 1;
    }
    expect(counts).toEqual({ info: 100, craft: 100, expression: 100, grammar: 100 });
    for (let round = 0; round < 100; round++) {
      const four = [0, 1, 2, 3].map((d) => lead(dayAfter("2026-01-03", round * 4 + d)));
      expect(new Set(four).size).toBe(4);
    }
  });

  it("keeps every skill in the day's list, the lead domain's skills first", () => {
    const today = rankDailySkills(rw, "reading", "2026-12-18");
    expect([...today].sort()).toEqual(rw.map((skill) => skill.id).sort());
    const first = today[0].split("-")[0];
    const size = rw.filter((skill) => skill.domainId === first).length;
    expect(today.slice(0, size).every((id) => id.startsWith(first))).toBe(true);
  });

  it("orders only the subject's skills, stably, and rotates them by day", () => {
    const today = rankDailySkills(skills, "math", "2026-11-08");
    expect([...today].sort()).toEqual(["ma-a", "ma-b", "ma-c"]);
    expect(rankDailySkills([...skills].reverse(), "math", "2026-11-08")).toEqual(today);
    expect(rankDailySkills(skills, "reading", "2026-11-08")).toEqual(["rw-a"]);
    const firsts = new Set(
      Array.from(
        { length: 30 },
        (_, day) =>
          rankDailySkills(skills, "math", `2026-11-${String(day + 1).padStart(2, "0")}`)[0]
      )
    );
    expect(firsts.size).toBe(3);
  });

  it("picks one question independent of row order and rotates it daily", () => {
    const day = "2026-11-08";
    const choice = selectDailyQuestionId(ids, "math", day);
    expect(ids).toContain(choice);
    expect(selectDailyQuestionId([...ids].reverse(), "math", day)).toBe(choice);
    expect(selectDailyQuestionId([], "math", day)).toBeNull();
    const days = new Set(
      Array.from({ length: 30 }, (_, d) =>
        selectDailyQuestionId(ids, "math", `2026-11-${String(d + 1).padStart(2, "0")}`)
      )
    );
    expect(days.size).toBeGreaterThan(15);
  });

  it("rejects invalid days", () => {
    expect(() => selectDailyQuestionId(ids, "math", "today")).toThrow("Invalid");
    expect(() => rankDailySkills(skills, "math", "today")).toThrow("Invalid");
  });
});

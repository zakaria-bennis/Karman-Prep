import { describe, expect, it } from "vitest";
import { AT_ANY_RANK, doorOf, DOORS, lockOf, nextDoor, openDoors, type Rank } from "./texas-doors";
import { awardOf, AWARDS, GPAS, nextAward, rowOf } from "./texas-award";
import { nextScore, scoreSays, TEXAS, TEXAS_CARD, TEXAS_PAGE } from "./texas";

const at = (short: string) => DOORS.find((d) => d.short === short)!;
const RANKS: readonly Rank[] = [5, 10, 25, 30, 50, 75, 100];

describe("the doors", () => {
  it("Texas Tech asks more of each quarter, and prints no score for the last", () => {
    expect(RANKS.map((rank) => lockOf(at("Texas Tech"), rank))).toEqual([
      { by: "rank" },
      { by: "rank" },
      { by: "score", score: 1180 },
      { by: "score", score: 1240 },
      { by: "score", score: 1240 },
      { by: "score", score: 1280 },
      { by: "review" },
    ]);
  });

  it("Texas State takes its top quarter by rank, and prints a score for every quarter under it", () => {
    expect(RANKS.map((rank) => lockOf(at("Texas State"), rank))).toEqual([
      { by: "rank" },
      { by: "rank" },
      { by: "rank" },
      { by: "score", score: 1090 },
      { by: "score", score: 1090 },
      { by: "score", score: 1250 },
      { by: "score", score: 1330 },
    ]);
  });

  it("Houston and North Texas print one score for every rank under their own line", () => {
    expect(lockOf(at("Houston"), 10)).toEqual({ by: "rank" });
    expect(lockOf(at("Houston"), 25)).toEqual({ by: "score", score: 1250 });
    expect(lockOf(at("Houston"), 100)).toEqual({ by: "score", score: 1250 });
    expect(lockOf(at("North Texas"), 30)).toEqual({ by: "rank" });
    expect(lockOf(at("North Texas"), 50)).toEqual({ by: "score", score: 1100 });
  });

  it("UT Austin opens by rank for the top 5% only, Texas A&M and UT Dallas for the top 10%", () => {
    expect(lockOf(at("UT Austin"), 5)).toEqual({ by: "rank" });
    expect(lockOf(at("UT Austin"), 10)).toEqual({ by: "review" });
    for (const short of ["Texas A&M", "UT Dallas"]) {
      expect(lockOf(at(short), 10)).toEqual({ by: "rank" });
      expect(lockOf(at(short), 25)).toEqual({ by: "review" });
    }
  });

  it("a door is open at its score and shut ten points under it", () => {
    for (const door of DOORS)
      for (const rank of RANKS) {
        const lock = lockOf(door, rank);
        if (lock.by !== "score") continue;
        expect(doorOf(door, { rank, score: lock.score })).toMatchObject({ open: true, togo: 0 });
        expect(doorOf(door, { rank, score: lock.score - 10 })).toMatchObject({
          open: false,
          togo: 10,
        });
        expect(lock.score % 10).toBe(0);
      }
  });

  it("counts the open doors, and names the next score that opens one more", () => {
    expect(openDoors({ rank: 5, score: 800 })).toBe(7);
    expect(openDoors({ rank: 10, score: 800 })).toBe(6);
    expect(openDoors({ rank: 50, score: 1000 })).toBe(0);
    expect(openDoors({ rank: 50, score: 1100 })).toBe(2);
    expect(openDoors({ rank: 50, score: 1600 })).toBe(4);
    expect(openDoors({ rank: 100, score: 1600 })).toBe(3);
    expect(nextDoor({ rank: 50, score: 1000 })).toBe(1090);
    expect(nextDoor({ rank: 50, score: 1090 })).toBe(1100);
    expect(nextDoor({ rank: 50, score: 1100 })).toBe(1240);
    expect(nextDoor({ rank: 50, score: 1250 })).toBeNull();
    expect(nextDoor({ rank: 5, score: 900 })).toBeNull();
  });

  it("three scores are sure with any rank, lowest first", () => {
    expect(AT_ANY_RANK.map((a) => [a.door.short, a.score])).toEqual([
      ["North Texas", 1100],
      ["Houston", 1250],
      ["Texas State", 1330],
    ]);
  });
});

describe("Texas Tech's award", () => {
  it("is the university's table, row by row", () => {
    expect(awardOf({ score: 1100, gpa: 3.96 })).toBe(5000);
    expect(awardOf({ score: 1290, gpa: 3.86 })).toBe(5000);
    expect(awardOf({ score: 1300, gpa: 3.66 })).toBe(3000);
    expect(awardOf({ score: 1490, gpa: 3.5 })).toBe(4000);
    expect(awardOf({ score: 1600, gpa: 3 })).toBe(4000);
    expect(awardOf({ score: 1500, gpa: 3.96 })).toBe(9000);
    expect(awardOf({ score: 1090, gpa: 3.96 })).toBeNull();
    expect(rowOf(1090)).toBe(-1);
  });

  it("never pays less for a higher score or a higher GPA", () => {
    AWARDS.forEach(([, pays], row) => {
      expect(pays).toHaveLength(GPAS.length);
      expect(pays).toEqual([...pays].sort((a, b) => a - b));
      if (row) pays.forEach((p, i) => expect(p).toBeGreaterThanOrEqual(AWARDS[row - 1][1][i]));
    });
  });

  it("names the next score that pays more, and skips a row that pays the same", () => {
    expect(nextAward({ score: 1000, gpa: 3.96 })).toEqual({ score: 1100, pays: 5000 });
    // with a 3.0 to 3.49, 1100 and 1200 pay the same $1,000
    expect(nextAward({ score: 1100, gpa: 3 })).toEqual({ score: 1300, pays: 1500 });
    expect(nextAward({ score: 1500, gpa: 3.5 })).toBeNull();
  });
});

describe("Texas's page", () => {
  it("says how far a score is from the next one that is sure with any rank", () => {
    expect([1000, 1100, 1250, 1330].map(nextScore)).toEqual([1100, 1250, 1330, null]);
    expect(scoreSays(1090)).toContain("10 points from 1100");
    expect(scoreSays(1100)).toBe(
      "1100 makes admission sure at North Texas with any class rank. 150 more points reach 1250, which does the same at Houston."
    );
    expect(scoreSays(1250)).toContain("North Texas and Houston");
    expect(scoreSays(1330)).toBe(
      "1330 makes admission sure at North Texas, Houston and Texas State with any class rank."
    );
    expect(scoreSays(1600)).not.toMatch(/more points|undefined|null/);
  });

  it("offers every rank and every GPA the logic knows", () => {
    expect(TEXAS_PAGE.doors.ranks.map(([rank]) => rank)).toEqual(RANKS);
    expect(TEXAS_PAGE.award.gpas.map(([gpa]) => gpa)).toEqual([...GPAS].reverse());
  });

  it("links each door to its university's own page, and lists it among the sources", () => {
    const sources = TEXAS.sources.map(([, url]) => url);
    for (const door of DOORS) {
      expect(door.url).toMatch(/^https:\/\/[^/]+\.edu\//);
      expect(sources).toContain(door.url);
    }
  });

  it("its share picture shows three of the scores", () => {
    expect(TEXAS_CARD.rows.map((r) => r.score)).toEqual(["1100", "1180", "1250"]);
  });

  it("never says the SAT isn't needed, and has no dash for show", () => {
    const words = JSON.stringify(TEXAS_PAGE);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(words).toContain(TEXAS.checked);
  });
});

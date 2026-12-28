import { describe, expect, it } from "vitest";
import {
  adds,
  GPAS,
  nearest,
  reads,
  student,
  tagOf,
  UAH_GRID,
  UAH_NO_SCORE,
  UAH_SCORES,
  UNIVERSITIES,
  type Gpa,
} from "./alabama-tags";
import {
  ALABAMA,
  ALABAMA_CARD,
  ALABAMA_PAGE,
  nearestSays,
  nextScore,
  price,
  scoreSays,
} from "./alabama";

const at = (short: string) => UNIVERSITIES.find((u) => u.short === short)!;
const tag = (short: string, day: number, best: number, gpa: Gpa) =>
  tagOf(at(short), student(day, best, gpa));
const got = (short: string, score: number, gpa: Gpa) => {
  const { step } = tag(short, score, score, gpa);
  return step ? [step.name, step.pays] : null;
};

describe("the price lists", () => {
  it("Alabama's is its own table: $1,000 a step, and a 3.5 lifts a student one whole step", () => {
    expect(got("Alabama", 1150, 3.5)).toBeNull();
    expect(got("Alabama", 1160, 3.5)).toEqual(["UA Recognition", 4000]);
    expect(got("Alabama", 1190, 3)).toBeNull();
    expect(got("Alabama", 1200, 3)).toEqual(["UA Recognition", 4000]);
    expect(got("Alabama", 1200, 3.5)).toEqual(["Crimson Achievement", 5000]);
    expect(got("Alabama", 1250, 3)).toEqual(["Crimson Achievement", 5000]);
    expect(got("Alabama", 1250, 3.75)).toEqual(["UA Legends", 6000]);
    expect(got("Alabama", 1290, 3)).toEqual(["UA Legends", 6000]);
    expect(got("Alabama", 1290, 3.5)).toEqual(["Capstone", 7000]);
    expect(got("Alabama", 1320, 3)).toEqual(["Capstone", 7000]);
    expect(got("Alabama", 1320, 4)).toEqual(["Collegiate", 8000]);
    expect(got("Alabama", 1350, 3)).toEqual(["Collegiate", 8000]);
    expect(got("Alabama", 1350, 3.5)).toEqual(["Foundation in Excellence", 9000]);
    expect(got("Alabama", 1600, 3)).toEqual(["Foundation in Excellence", 9000]);
    expect(got("Alabama", 1360, 3.5)).toEqual(["Presidential", "tuition"]);
    // the Elite award is for a 4.0 and a perfect score
    expect(got("Alabama", 1600, 3.75)).toEqual(["Presidential", "tuition"]);
    expect(got("Alabama", 1590, 4)).toEqual(["Presidential", "tuition"]);
    expect(got("Alabama", 1600, 4)).toEqual(["Presidential Elite", "more"]);
  });

  it("UAB's is its own table", () => {
    expect(got("UAB", 1090, 3.5)).toBeNull();
    expect(got("UAB", 1100, 3.5)).toEqual(["Blazer", 4000]);
    expect(got("UAB", 1150, 3)).toBeNull();
    expect(got("UAB", 1160, 3)).toEqual(["Blazer", 4000]);
    expect(got("UAB", 1160, 3.5)).toEqual(["Green & Gold", 5000]);
    expect(got("UAB", 1260, 3)).toEqual(["Green & Gold", 5000]);
    expect(got("UAB", 1260, 3.75)).toEqual(["Provost", 8000]);
    expect(got("UAB", 1360, 3)).toEqual(["Provost", 8000]);
    expect(got("UAB", 1360, 4)).toEqual(["Presidential", 12000]);
  });

  it("Auburn's chart starts at a 3.5, in the SAT scores its own table of equivalents gives", () => {
    expect(at("Auburn").steps[3]).toEqual([]);
    expect(got("Auburn", 1220, 3.5)).toBeNull();
    expect(got("Auburn", 1230, 3.5)).toEqual(["Fearless and True", 3000]);
    expect(got("Auburn", 1300, 3.5)).toEqual(["Spirit of Auburn University", 5000]);
    expect(got("Auburn", 1360, 3.75)).toEqual(["Spirit of Auburn Founders", 9500]);
    expect(got("Auburn", 1450, 3.75)).toEqual(["Spirit of Auburn Presidential", 12000]);
    expect(got("Auburn", 1600, 3.75)).toEqual(["Spirit of Auburn Presidential", 12000]);
    expect(got("Auburn", 1520, 4)).toEqual(["Spirit of Auburn Presidential", 12000]);
    expect(got("Auburn", 1530, 4)).toEqual(["Presidential Excellence", 13874]);
  });

  it("UAH's grid is the university's, cell by cell", () => {
    expect(UAH_SCORES).toEqual([1060, 1160, 1260, 1330, 1390]);
    expect(UAH_GRID).toEqual({
      3: [0, 2000, 2000, 3000, 4000],
      3.5: [2000, 3000, 4000, 5000, 7000],
      3.75: [5000, 5000, 6000, 7000, 8500],
      4: [6000, 6000, 7000, 8500, "tuition"],
    });
    expect(UAH_NO_SCORE).toEqual({ 3: 0, 3.5: 2000, 3.75: 4000, 4: 5000 });
    for (const gpa of GPAS)
      UAH_SCORES.forEach((score, i) => {
        const pays = UAH_GRID[gpa][i];
        expect(got("UAH", score, gpa)?.[1] ?? 0, `${gpa} at ${score}`).toBe(pays);
        // and to the end of its column
        const last = (UAH_SCORES[i + 1] ?? 1610) - 10;
        expect(got("UAH", last, gpa)?.[1] ?? 0, `${gpa} at ${last}`).toBe(pays);
      });
    expect(got("UAH", 1260, 3.5)?.[0]).toBe("Titan III");
    expect(got("UAH", 1260, 4)?.[0]).toBe("Atlas D");
    expect(got("UAH", 1390, 4)?.[0]).toBe("Saturn V");
    expect(got("UAH", 1050, 4)).toBeNull();
  });

  it("every step is a score the SAT can give, and pays more than the one before", () => {
    for (const u of UNIVERSITIES)
      for (const gpa of GPAS) {
        const steps = u.steps[gpa];
        expect(steps.map((s) => s.from)).toEqual(
          [...steps.map((s) => s.from)].sort((a, b) => a - b)
        );
        steps.forEach((s, i) => {
          expect(s.from % 10, `${u.short} ${s.name}`).toBe(0);
          expect(s.from).toBeLessThanOrEqual(1600);
          const before = steps[i - 1]?.pays;
          if (typeof s.pays === "number" && typeof before === "number")
            expect(s.pays, `${u.short} ${gpa} ${s.name}`).toBeGreaterThan(before);
          if (typeof s.pays === "number" && i) expect(typeof before).toBe("number");
        });
      }
  });
});

describe("which score a university reads", () => {
  it("Alabama and UAB read one test day; Auburn and UAH the best sections", () => {
    expect(UNIVERSITIES.map((u) => [u.short, u.counts])).toEqual([
      ["Alabama", "day"],
      ["UAB", "day"],
      ["Auburn", "best"],
      ["UAH", "best"],
    ]);
    const me = student(1200, 1260, 3.5);
    expect(UNIVERSITIES.map((u) => reads(u, me))).toEqual([1200, 1200, 1260, 1260]);
    expect(tag("Alabama", 1200, 1260, 3.5).step?.name).toBe("Crimson Achievement");
    expect(tag("UAH", 1200, 1260, 3.5).step?.pays).toBe(4000);
  });

  it("a superscore is never under the best day", () => {
    expect(student(1300, 1200, 3.5).best).toBe(1300);
    expect(student(1300, 1340, 3.5).best).toBe(1340);
  });

  it("says how far the next step is, and how far the score has come toward it", () => {
    expect(tag("Alabama", 1200, 1200, 3.5)).toMatchObject({ togo: 30, along: 0 });
    expect(tag("Alabama", 1210, 1210, 3.5)).toMatchObject({ togo: 20 });
    expect(tag("Alabama", 1210, 1210, 3.5).along).toBeCloseTo(1 / 3);
    expect(tag("Alabama", 1100, 1100, 3.5)).toMatchObject({ step: null, togo: 60, along: 0.4 });
    expect(tag("Alabama", 900, 900, 3.5).along).toBe(0);
    expect(tag("UAB", 1360, 1360, 3.5)).toMatchObject({ next: null, togo: 0, along: 1 });
    expect(tag("Auburn", 1500, 1500, 3)).toMatchObject({ step: null, next: null });
  });

  it("names the nearest step of the four, and what it adds", () => {
    const me = student(1200, 1230, 3.5);
    expect(nearest(me)).toMatchObject({ togo: 30, step: { name: "UA Legends" } });
    expect(adds(tagOf(at("Alabama"), me))).toBe(1000);
    expect(nearestSays(me)).toBe(
      "30 more points on one test day reach UA Legends at Alabama: $1,000 more a year."
    );
    expect(nearestSays(student(1340, 1400, 4))).toBe(
      "20 more points on one test day reach Presidential at Alabama: tuition."
    );
    expect(nearestSays(student(1240, 1250, 3.5))).toBe(
      "10 more points on your superscore reach Titan III at UAH: $1,000 more a year."
    );
    expect(nearest(student(1600, 1600, 4))).toBeNull();
    expect(nearestSays(student(1600, 1600, 4))).toBe("You're at the top of all four lists.");
    expect(nearestSays(student(800, 800, 3))).not.toMatch(/undefined|null|NaN/);
  });
});

describe("Alabama's page", () => {
  it("the score box says what one test day pays with a 3.5, at each edge", () => {
    expect([1000, 1100, 1160, 1200, 1360].map(nextScore)).toEqual([1100, 1160, 1200, 1230, null]);
    expect(scoreSays(1040)).toBe(
      "With a 3.5 GPA, you're 60 points from 1100 on one test day, which pays $4,000 a year at UAB."
    );
    expect(scoreSays(1200)).toBe(
      "With a 3.5 GPA, 1200 on one test day pays $5,000 a year at Alabama and $5,000 a year at UAB. 30 more points reach 1230, which pays $6,000 a year at Alabama."
    );
    expect(scoreSays(1100)).toBe(
      "With a 3.5 GPA, 1100 on one test day pays $4,000 a year at UAB. 60 more points reach 1160, which pays $4,000 a year at Alabama."
    );
    expect(scoreSays(1360)).toBe(
      "With a 3.5 GPA, 1360 on one test day pays tuition at Alabama and $12,000 a year at UAB."
    );
    for (let score = 400; score <= 1600; score += 10)
      expect(scoreSays(score), String(score)).not.toMatch(/undefined|null|NaN|^$/);
  });

  it("prints a price as the university does", () => {
    expect([4000, 13874, "tuition", "more"].map((p) => price(p as never))).toEqual([
      "$4,000",
      "$13,874",
      "Tuition",
      "Tuition and more",
    ]);
  });

  it("offers every GPA the lists know, and what it says of the lists is what they hold", () => {
    expect(ALABAMA_PAGE.tags.gpas.map(([gpa]) => gpa)).toEqual(GPAS);
    const [, , step, uah] = ALABAMA_PAGE.rules.items;
    expect(step[1]).toContain(
      "A 1260 on one day is $6,000 a year at Alabama with a 3.2, and $7,000"
    );
    expect(got("Alabama", 1260, 3)?.[1]).toBe(6000);
    expect(got("Alabama", 1260, 3.5)?.[1]).toBe(7000);
    expect(uah[1]).toBe(
      "UAH prints $4,000 a year with a GPA of 3.75 and no score. A 1390 superscore with the same GPA is $8,500 a year. With a 4.0 it is $5,000 a year with no score, and tuition with a 1390."
    );
    expect(ALABAMA_PAGE.tags.note).toContain("$13,874");
  });

  it("links each university to its own list, and lists it among the sources", () => {
    const sources = ALABAMA.sources.map(([, url]) => url);
    for (const u of UNIVERSITIES) {
      expect(u.url).toMatch(/^https:\/\/[^/]+\.edu\//);
      expect(sources).toContain(u.url);
    }
  });

  it("its share picture shows the score for each top award with a 3.5", () => {
    expect(ALABAMA_CARD.rows.map((r) => r.score)).toEqual(["1360", "1360", "1390"]);
  });

  it("never says the SAT isn't needed, and has no dash for show", () => {
    const words = JSON.stringify(ALABAMA_PAGE);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(words).toContain(ALABAMA.checked);
  });
});

import { describe, expect, it } from "vitest";
import { SAT_TESTS } from "../sat-tests";
import {
  nextAdds,
  nextTech,
  nextUl,
  techAdds,
  TECH_ROWS,
  UL_ROWS,
  ulAdds,
  GPAS as ADD_GPAS,
} from "./louisiana-adds";
import {
  above,
  EXCELLENCE,
  GPAS,
  gpaShort,
  holds,
  nextStep,
  semestersOf,
  stepAt,
  stepOf,
  STEPS,
  unsure,
} from "./louisiana-tops";
import {
  LA_TECH,
  LOUISIANA,
  LOUISIANA_CARD,
  LOUISIANA_PAGE,
  LSU,
  nextScore,
  scoreSays,
  UL,
} from "./louisiana";

const names = (i: number) => STEPS[i]?.name ?? null;

describe("the TOPS steps", () => {
  it("are LOSFA's five scores, each with its ACT score and core GPA, lowest first", () => {
    expect(STEPS.map((s) => [s.name, s.score, s.act, s.gpa])).toEqual([
      ["Tech", 920, 17, 2.5],
      ["Opportunity", 1030, 20, 2.5],
      ["Performance", 1130, 23, 3.25],
      ["Honors", 1260, 27, 3.5],
      ["Excellence", 1400, 31, 3.5],
    ]);
    for (const s of STEPS) {
      expect(s.score % 10).toBe(0);
      expect(s.url).toMatch(/^https:\/\/losfa\.laregents\.edu\/tops\//);
    }
  });

  it("a score stands on a step at its number and under it ten points lower", () => {
    STEPS.forEach((s, i) => {
      expect(stepAt(s.score)).toBe(i);
      expect(stepAt(s.score - 10)).toBe(i - 1);
    });
  });

  it("the grades hold a student down however high the score", () => {
    expect(names(stepOf({ score: 1600, gpa: 3.5 }))).toBe("Excellence");
    expect(names(stepOf({ score: 1600, gpa: 3.25 }))).toBe("Performance");
    expect(names(stepOf({ score: 1600, gpa: 2.5 }))).toBe("Opportunity");
    expect(names(stepOf({ score: 1600, gpa: 2 }))).toBeNull();
    expect(names(stepOf({ score: 1000, gpa: 3.5 }))).toBe("Tech");
    expect(names(stepOf({ score: 910, gpa: 3.5 }))).toBeNull();
  });

  it("says what keeps a student off a step", () => {
    const honors = STEPS[3];
    expect(holds(honors, { score: 1260, gpa: 3.5 })).toBeNull();
    expect(holds(honors, { score: 1250, gpa: 3.5 })).toBe("score");
    expect(holds(honors, { score: 1260, gpa: 3.25 })).toBe("gpa");
    expect(holds(honors, { score: 1250, gpa: 3.25 })).toBe("both");
  });

  it("names the next step more points alone would reach, and the one only grades would", () => {
    expect(nextStep({ score: 1200, gpa: 3.5 })).toEqual({ step: STEPS[3], togo: 60 });
    expect(nextStep({ score: 900, gpa: 2.5 })).toEqual({ step: STEPS[0], togo: 20 });
    // with a 3.25, no number of points reaches Honors
    expect(nextStep({ score: 1200, gpa: 3.25 })).toBeNull();
    expect(above({ score: 1200, gpa: 3.25 })).toEqual({ step: STEPS[3], held: "both" });
    expect(above({ score: 1300, gpa: 3.25 })).toEqual({ step: STEPS[3], held: "gpa" });
    expect(above({ score: 1400, gpa: 3.5 })).toBeNull();
    expect(gpaShort({ score: 1300, gpa: 2.5 })?.name).toBe("Honors");
    expect(gpaShort({ score: 1200, gpa: 3.25 })).toBeNull();
    expect(nextStep({ score: 1600, gpa: 2 })).toBeNull();
  });

  it("counts eight semesters where LOSFA does, and takes one off a late score", () => {
    expect(semestersOf({ score: 1130, gpa: 3.5, when: "march" })).toEqual({ of: 8, paid: 8 });
    expect(semestersOf({ score: 1130, gpa: 3.5, when: "late" })).toEqual({ of: 8, paid: 7 });
    // LOSFA's Q&A gives no count for Tech (two years) or Excellence
    expect(semestersOf({ score: 950, gpa: 3.5, when: "late" })).toBeNull();
    expect(semestersOf({ score: 1400, gpa: 3.5, when: "march" })).toBeNull();
    expect(semestersOf({ score: 900, gpa: 3.5, when: "march" })).toBeNull();
  });

  it("is unsure only between LOSFA's two scores for Excellence", () => {
    expect([EXCELLENCE.printed, EXCELLENCE.sure]).toEqual([1390, 1400]);
    expect(unsure({ score: 1380, gpa: 3.5 })).toBe(false);
    expect(unsure({ score: 1390, gpa: 3.5 })).toBe(true);
    expect(unsure({ score: 1390, gpa: 3.25 })).toBe(false);
    expect(unsure({ score: 1400, gpa: 3.5 })).toBe(false);
    expect(names(stepOf({ score: 1390, gpa: 3.5 }))).toBe("Honors");
  });
});

describe("what two universities add", () => {
  it("is Louisiana Tech's table, row by row", () => {
    expect(techAdds({ score: 1030, gpa: 3.75 })).toMatchObject({
      pays: 1000,
      from: 1030,
      to: 1120,
    });
    expect(techAdds({ score: 1030, gpa: 3 })).toBeNull();
    expect(techAdds({ score: 1130, gpa: 3 })).toMatchObject({ pays: 2000, to: 1190 });
    expect(techAdds({ score: 1250, gpa: 3.75 })).toMatchObject({
      pays: 3500,
      from: 1200,
      to: 1250,
    });
    expect(techAdds({ score: 1260, gpa: 3 })).toMatchObject({ pays: 4000, to: 1320 });
    expect(techAdds({ score: 1380, gpa: 3 })).toMatchObject({ pays: 5000, from: 1330 });
    expect(techAdds({ score: 1410, gpa: 3.75 })).toMatchObject({ pays: 6500, from: 1390 });
    expect(techAdds({ score: 1440, gpa: 3 })).toMatchObject({
      pays: 8000,
      name: "Deans' Scholarship",
    });
    expect(techAdds({ score: 1600, gpa: 3.75 })).toMatchObject({ pays: 9500, to: 1600 });
    expect(techAdds({ score: 1600, gpa: 0 })).toBeNull();
    expect(techAdds({ score: 1020, gpa: 3.75 })).toBeNull();
  });

  it("is UL Lafayette's three awards, each a semester", () => {
    expect(ulAdds({ score: 1120, gpa: 3 })).toBeNull();
    expect(ulAdds({ score: 1130, gpa: 3 })).toMatchObject({
      name: "Cypress",
      pays: 1250,
      housing: 0,
      to: 1290,
    });
    expect(ulAdds({ score: 1300, gpa: 3.75 })).toMatchObject({
      name: "Magnolia",
      pays: 2000,
      housing: 1000,
      to: 1410,
    });
    expect(ulAdds({ score: 1420, gpa: 3 })).toMatchObject({
      name: "Live Oak",
      pays: 3000,
      housing: 2000,
      to: 1600,
    });
    expect(ulAdds({ score: 1600, gpa: 0 })).toBeNull();
  });

  it("never pays less for a higher score or a higher GPA", () => {
    TECH_ROWS.forEach(([, , low, high], i) => {
      if (low !== null) expect(high).toBeGreaterThan(low);
      if (i) expect(high).toBeGreaterThan(TECH_ROWS[i - 1][3]);
    });
    UL_ROWS.forEach(([, , pays], i) => i && expect(pays).toBeGreaterThan(UL_ROWS[i - 1][2]));
    for (const rows of [TECH_ROWS, UL_ROWS]) for (const [from] of rows) expect(from % 10).toBe(0);
  });

  it("names the next score that pays more", () => {
    expect(nextTech({ score: 1000, gpa: 3 })).toMatchObject({ score: 1130, adds: { pays: 2000 } });
    expect(nextTech({ score: 1000, gpa: 3.75 })).toMatchObject({
      score: 1030,
      adds: { pays: 1000 },
    });
    expect(nextTech({ score: 1450, gpa: 3 })).toBeNull();
    expect(nextUl({ score: 1200, gpa: 3 })).toMatchObject({ score: 1300, adds: { pays: 2000 } });
    expect(nextUl({ score: 1420, gpa: 3 })).toBeNull();
    expect(nextAdds({ score: 1200, gpa: 3 })).toBe(1260);
    expect(nextAdds({ score: 1270, gpa: 3 })).toBe(1300);
    expect(nextAdds({ score: 1500, gpa: 3.75 })).toBeNull();
    expect(nextAdds({ score: 1000, gpa: 0 })).toBeNull();
  });
});

describe("Louisiana's page", () => {
  it("says what a score alone does at each edge", () => {
    expect([900, 920, 1030, 1130, 1260, 1390, 1400].map(nextScore)).toEqual([
      920,
      1030,
      1130,
      1260,
      1400,
      1400,
      null,
    ]);
    expect(scoreSays(910)).toContain("10 points from 920, the score for TOPS Tech");
    expect(scoreSays(1200)).toBe(
      "1200 meets the score for TOPS Performance, which also asks for a 3.25 core GPA. 60 more points reach 1260, the score for Honors."
    );
    expect(scoreSays(1030)).toContain("a 2.5 core GPA");
    expect(scoreSays(1600)).toContain("every TOPS award");
    expect(scoreSays(1600)).not.toMatch(/more points|undefined|null/);
  });

  it("offers every GPA and every date the logic knows", () => {
    expect(LOUISIANA_PAGE.steps.gpas.map(([gpa]) => gpa)).toEqual([...GPAS].reverse());
    expect(LOUISIANA_PAGE.steps.whens.map(([when]) => when)).toEqual(["march", "late"]);
    expect(LOUISIANA_PAGE.adds.gpas.map(([gpa]) => gpa)).toEqual([...ADD_GPAS].reverse());
    expect(Object.keys(LOUISIANA_PAGE.steps.pays)).toEqual(STEPS.map((s) => s.name));
  });

  it("gives the class of 2027 College Board's own dates", () => {
    // LOSFA names the month; the day is College Board's (sat-tests.ts)
    expect(SAT_TESTS.map((t) => t.day)).toEqual(["2027-03-06", "2027-05-01", "2027-06-05"]);
    expect(LOUISIANA_PAGE.clock).toBe(
      "Class of 2027: March 6 is the last SAT that counts in full for TOPS."
    );
    expect(LOUISIANA_PAGE.steps.seniors).toBe(
      "For the class of 2027, the March 6 SAT is the last one that counts in full, and registration for it closes on February 19. A score from May 1 or June 5 still counts, and costs one semester."
    );
  });

  it("links each step and each university to its own page, and lists it among the sources", () => {
    const sources = LOUISIANA.sources.map(([, url]) => url);
    for (const { url } of [...STEPS, LA_TECH, UL, LSU]) {
      expect(url).toMatch(/^https:\/\/[^/]+\.edu\//);
      expect(sources).toContain(url);
    }
    expect(new Set(sources).size).toBe(sources.length);
    expect(LSU.from).toBeLessThan(LSU.to);
  });

  it("its share picture shows three of the steps", () => {
    expect(LOUISIANA_CARD.rows.map((r) => [r.name, r.score])).toEqual([
      ["TOPS Opportunity", "1030"],
      ["TOPS Performance", "1130"],
      ["TOPS Honors", "1260"],
    ]);
  });

  it("never says the SAT isn't needed, has no dash for show, and says the day it was checked", () => {
    const words = JSON.stringify(LOUISIANA_PAGE);
    expect(words).not.toMatch(/test.optional|not (needed|required)|—/i);
    expect(words).toContain(LOUISIANA.checked);
    // LOSFA prints two scores for Excellence: the page says both wherever it says one
    expect(LOUISIANA_PAGE.steps.unsure).toContain("1390");
    expect(LOUISIANA_PAGE.steps.unsure).toContain("1400");
  });
});

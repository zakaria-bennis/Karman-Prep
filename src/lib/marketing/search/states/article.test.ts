// The state articles: the words agree with the tables beside them, every logo is there, and no date has passed.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nextDatesLine, type StateArticle, type StateBlock } from "./article";
import { FLORIDA, FLORIDA_CARD } from "./florida";
import { GEORGIA } from "./georgia";
import { ARTICLES } from "./index";
import { LOUISIANA } from "./louisiana";
import { SOUTH_CAROLINA, SOUTH_CAROLINA_CARD } from "./south-carolina";
import { TEXAS, TEXAS_CARD } from "./texas";
import { WEST_VIRGINIA, WEST_VIRGINIA_CARD } from "./west-virginia";

const blocks = (a: StateArticle): StateBlock[] => [
  ...a.opening,
  ...a.sections.flatMap((s) => s.blocks),
];
const tables = (a: StateArticle) => blocks(a).flatMap((b) => ("table" in b ? [b.table] : []));

describe.each(ARTICLES)("$name", (a) => {
  it("has every logo it names, by day and by night", () => {
    for (const { school } of tables(a).flatMap((t) => t.rows))
      if (school.logo)
        for (const hour of ["", "night/"])
          expect(existsSync(`public/site/schools/${hour}${school.logo}.svg`), school.name).toBe(
            true
          );
  });

  it("has a number under every heading of every table", () => {
    for (const t of tables(a))
      for (const r of t.rows) {
        expect(r.cells.length, `${t.about}: ${r.school.name}`).toBe(t.columns.length - 1);
        expect(t.key).toBeLessThan(r.cells.length);
      }
  });

  it("asks for one thing, once, after the words", () => {
    const buttons = blocks(a).filter((b) => "test" in b);
    expect(buttons).toHaveLength(1);
    expect(a.sections.at(-1)!.blocks.at(-1)).toBe(buttons[0]);
  });

  it("never says the SAT isn't needed, and types no SAT date by hand", () => {
    const words = JSON.stringify(a);
    expect(words).not.toMatch(/test.optional|(isn['’]t|not) (needed|required)|—|–/i);
    expect(words).not.toMatch(/next SAT date/i);
    expect(new Set(a.sections.map((s) => s.id)).size).toBe(a.sections.length);
  });
});

describe("the next SAT dates", () => {
  const on = (day: string) => new Date(`${day}T18:00:00Z`);
  it("are the ones to come, with each year said once", () => {
    expect(nextDatesLine(3, on("2026-12-28"))).toBe(
      "The next SAT dates are March 6, May 1 and June 5, 2027."
    );
    expect(nextDatesLine(3, on("2027-03-07"))).toBe(
      "The next SAT dates are May 1, June 5 and August 28, 2027."
    );
    expect(nextDatesLine(3, on("2027-11-01"))).toBe(
      "The next SAT dates are November 6, December 4, 2027 and March 4, 2028."
    );
  });
  it("say nothing when the list has run out", () => {
    expect(nextDatesLine(3, on("2030-01-01"))).toBe("");
    expect(nextDatesLine(3, on("2028-05-20"))).toBe("The next SAT date is June 3, 2028.");
  });
});

describe("Georgia's numbers", () => {
  /** The state's own formula, as the page gives it. */
  const index = (gpa: number, sat: number) => 500 * gpa + 1.06 * sat - 74;
  const said = blocks(GEORGIA)
    .map((b) => ("p" in b ? b.p : ""))
    .join(" ");
  const cells = (table: number, school: string) =>
    tables(GEORGIA)[table].rows.find((r) => r.school.name === school)!.cells;

  it("the two students at Georgia State need the scores the page says, and 10 points less is not enough", () => {
    const asks = Number(cells(1, "Georgia State")[2]);
    expect(said).toContain("With a 3.0 GPA, you need a 1020. With a 2.75, you need an 1140.");
    for (const [gpa, sat] of [
      [3, 1020],
      [2.75, 1140],
    ]) {
      expect(index(gpa, sat)).toBeGreaterThanOrEqual(asks);
      expect(index(gpa, sat - 10)).toBeLessThan(asks);
    }
    // "100 points on the SAT count about as much as 0.2 on your GPA"
    expect(Math.abs(1.06 * 100 - 500 * 0.2)).toBeLessThan(10);
  });

  it("the words repeat the tables", () => {
    expect(GEORGIA.lead).toContain("scored 1360 or higher");
    expect(cells(0, "University of Georgia")[0]).toBe("1360 to 1500");
    expect(GEORGIA.lead).toContain("from a 920");
    expect(Math.min(...tables(GEORGIA)[1].rows.map((r) => Number(r.cells[0])))).toBe(920);
    expect(said).toContain(`Zell Miller still pays ${cells(2, "University of Georgia")[1]}`);
  });

  it("Zell Miller is never sold as much more than HOPE", () => {
    const money = (s: string) => Number(s.replace(/\D/g, ""));
    for (const { cells: c } of tables(GEORGIA)[2].rows) {
      expect(money(c[1])).toBeGreaterThan(money(c[0]));
      expect(money(c[1]) / money(c[0])).toBeLessThan(1.02);
    }
    expect(said).toContain("At 15 hours, the two are close.");
  });
});

describe("Louisiana's numbers", () => {
  const said = JSON.stringify(blocks(LOUISIANA));
  const [awards, pays] = tables(LOUISIANA);
  const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;
  const year = (school: string) =>
    pays.rows
      .find((r) => r.school.name === school)!
      .cells.map((c) => Number(c.replace(/[$,]/g, "")));

  it("the awards rise, in scores the SAT can give, and the first lines say the same", () => {
    const scores = awards.rows.map((r) => Number(r.cells[0]));
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    for (const s of scores) expect(s % 10).toBe(0);
    expect(LOUISIANA.lead).toContain(`starts at a ${scores[0]} on the SAT`);
    expect(LOUISIANA.lead).toContain(`starts at a ${scores.at(-1)} with`);
  });

  it("what Excellence adds is the difference between its column and the one before", () => {
    const [, lsuHonors, lsuTop] = year("LSU");
    const [, lafayetteHonors, lafayetteTop] = year("UL Lafayette");
    expect(said).toContain(`${dollars(lsuTop - lsuHonors)} more each year`);
    expect(said).toContain(`At UL Lafayette it’s ${dollars(lafayetteTop - lafayetteHonors)}`);
  });

  it("a late score at LSU: eight semesters of one award against seven of the next", () => {
    // what the state's own example pays for one semester; the year in the table is it doubled, rounded down
    const semester = 3731.49;
    const [opportunity, , top] = year("LSU");
    expect(Math.floor(semester * 2)).toBe(opportunity);
    const about = (n: number) => dollars(Math.round(n / 100) * 100);
    expect(said).toContain(`about ${about(semester * 8)} over eight`);
    expect(said).toContain(`about ${about((semester + 200) * 7)} over seven`);
    expect(said).toContain(`pay ${dollars((top / 2) * 7)}`);
  });

  it("the example student has one total on both days, and best sections worth more", () => {
    expect(540 + 560).toBe(600 + 500);
    expect(said).toContain("Both days add up to 1100");
    expect(said).toContain(`would make ${600 + 560}`);
  });
});

describe("Texas's numbers", () => {
  const said = JSON.stringify([TEXAS.lead, ...blocks(TEXAS)]);
  const [ranks, pays] = tables(TEXAS);
  const row = (school: string) => ranks.rows.find((r) => r.school.name === school)!.cells;

  it("a lower rank never needs a lower score, and every score is one the SAT can give", () => {
    for (const { school, cells } of ranks.rows) {
      const scores = cells.map(Number).filter(Boolean);
      expect(scores, school.name).toEqual([...scores].sort((a, b) => a - b));
      for (const s of scores) expect(s % 10).toBe(0);
    }
  });

  it("the words and the share picture repeat the tables", () => {
    const [, second, third] = row("UT Arlington");
    expect(said).toContain(`5 advanced credits beside the ${second} and 9 beside the ${third}`);
    expect(said).toContain("At North Texas an 1100 is enough at any rank, and at Houston a 1250");
    expect(said).toContain("**University of Houston:** a 1250");
    expect(said).toContain("**University of North Texas:** an 1100");
    expect(TEXAS_CARD.rows.map((r) => r.score)).toEqual([row("Texas Tech")[1], "1250", "1100"]);
  });

  it("10 points from 1390 to 1400 add $1,500 at every GPA in the table", () => {
    const money = (from: string) =>
      pays.rows
        .find((r) => r.school.name.startsWith(from))!
        .cells.map((c) => Number(c.replace(/[$,]/g, "")));
    expect(money("1400").map((n, i) => n - money("1300")[i])).toEqual([1500, 1500, 1500]);
    expect(said).toContain("add $1,500 a year at every GPA");
  });

  it("the example student has the same total twice, and best sections worth more", () => {
    // 640 in Math one day, 610 in Reading and Writing another, 1200 both times
    expect(said).toContain("with a total of 1200 both times. Texas Tech counts a 1250");
    expect(640 + 610).toBe(1250);
  });
});

const about = (n: number, to = 100) => `$${(Math.round(n / to) * to).toLocaleString("en-US")}`;
const cash = (s: string) => Number(s.replace(/[$,]/g, "")) || 0;

describe("Florida's numbers", () => {
  const said = JSON.stringify([FLORIDA.lead, ...blocks(FLORIDA)]);
  const [awards, colleges] = tables(FLORIDA);
  const [medallion, academic] = awards.rows.map((r) => r.cells.map(Number));

  it("the first lines, the title of the money and the share picture repeat the table", () => {
    expect(FLORIDA.lead).toContain(`a ${medallion[0]} on the SAT`);
    expect(FLORIDA.lead).toContain(`A ${academic[0]} is the score`);
    expect(FLORIDA.sections[1].title).toContain(`${academic[0] - medallion[0]} more points`);
    for (const row of [medallion, academic]) expect(row[1]).toBeGreaterThan(row[0]);
    expect(FLORIDA_CARD.rows.map((r) => Number(r.score))).toEqual([
      medallion[0],
      academic[0],
      academic[1],
    ]);
  });

  it("a year and 120 credits come from the university's own rates", () => {
    expect(said).toContain("$160.90 a credit");
    expect(said).toContain("$214.54");
    expect(said).toContain(`about ${about(160.9 * 30)} or about ${about(214.54 * 30)}`);
    expect(said).toContain(`about ${about(160.9 * 120)} with the Medallion`);
    expect(said).toContain(`about ${about(214.54 * 120)} with the Academic`);
  });

  it("the example student is 20 points short, and the Academic score sits where the words say", () => {
    expect(1310 + 20).toBe(academic[0]);
    const range = (from: string) =>
      colleges.rows
        .find((r) => r.school.name === from)!
        .cells[0].split(" to ")
        .map(Number);
    for (const name of ["Central Florida", "South Florida", "Florida International"]) {
      expect(range(name)[0], name).toBeLessThanOrEqual(academic[0]);
      expect(range(name)[1], name).toBeGreaterThanOrEqual(academic[0]);
    }
    for (const name of ["University of Florida", "Florida State"])
      expect(range(name)[0], name).toBeGreaterThan(academic[0]);
  });
});

describe("South Carolina's numbers", () => {
  const [asks, pays] = tables(SOUTH_CAROLINA);

  it("each four years are the first and three more, and the first lines and the picture say the same", () => {
    for (const { school, cells } of pays.rows)
      expect(cash(cells[0]) + 3 * cash(cells[1]), school.name).toBe(cash(cells[2]));
    const [, life, palmetto] = pays.rows.map((r) => r.cells[2]);
    expect(SOUTH_CAROLINA.lead).toContain(`LIFE, worth up to ${life}`);
    expect(SOUTH_CAROLINA.lead).toContain(`Palmetto Fellows, worth up to ${palmetto}`);
    const scores = asks.rows.map((r) => r.cells[0]);
    expect(SOUTH_CAROLINA_CARD.rows.map((r) => r.score)).toEqual(scores);
    for (const s of scores) expect(SOUTH_CAROLINA.headline).toContain(s);
  });

  it("the state's own two examples of class rank", () => {
    expect(Math.ceil(185 * 0.06)).toBe(12);
    expect(((13 / 43) * 100).toFixed(2)).toBe("30.23");
  });
});

describe("West Virginia's numbers", () => {
  const said = JSON.stringify([WEST_VIRGINIA.lead, ...blocks(WEST_VIRGINIA)]);
  const [pays] = tables(WEST_VIRGINIA);

  it("the last column adds up, and a year costs more than the two pay", () => {
    for (const { school, cells } of pays.rows) {
      expect(cash(cells[0]) + cash(cells[1]), school.name).toBe(cash(cells[2]));
      expect(cash(cells[2])).toBeLessThan(12_700);
    }
    expect(said).toContain("at least $12,700");
  });

  it("the example student reaches the PROMISE score, and the picture repeats the words", () => {
    expect(560 + 520).toBe(1080);
    expect(WEST_VIRGINIA.headline).toContain("1080");
    for (const { score } of WEST_VIRGINIA_CARD.rows) expect(said).toContain(score);
  });
});

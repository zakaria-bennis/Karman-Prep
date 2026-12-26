// The deadlines the country pages show: the same days as the rest of Karman, and the right moment on each
// country's own clock.
import { describe, expect, it } from "vitest";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { countryAt } from "./countries";
import { dayIn, deadlineAt, deadlineIn, SAT_TESTS, stageOf, testsFrom } from "./sat-tests";

describe("the coming SATs", () => {
  it("are days the app's own calendar has, each a Saturday after its deadlines", () => {
    const known = STATIC_SAT_DATES.map((r) => r.test_date);
    for (const t of SAT_TESTS) {
      expect(known).toContain(t.day);
      expect(new Date(`${t.day}T12:00:00Z`).getUTCDay()).toBe(6);
      expect(t.register < t.late && t.late < t.day).toBe(true);
    }
  });

  it("leave the page the day after they are given", () => {
    expect(testsFrom("2027-03-06")[0].day).toBe("2027-03-06");
    expect(testsFrom("2027-03-07")[0].day).toBe("2027-05-01");
    expect(testsFrom("2027-06-06")).toEqual([]);
  });

  it("end at 11:59 p.m. Eastern, in winter and in summer time", () => {
    expect(deadlineAt("2027-02-19").toISOString()).toBe("2027-02-20T04:59:00.000Z");
    expect(deadlineAt("2027-04-16").toISOString()).toBe("2027-04-17T03:59:00.000Z");
  });

  it("move to the late deadline, then close, before the test itself", () => {
    const march = SAT_TESTS[0];
    expect(stageOf(march, "2027-02-19")).toBe("register");
    expect(stageOf(march, "2027-02-20")).toBe("late");
    expect(stageOf(march, "2027-02-24")).toBe("closed");
  });

  it("are right in Morocco, whatever copy of the time zones the server has", () => {
    // GMT all year since September 20, 2026 (docs/search/north-africa.md)
    const { zone } = countryAt("morocco")!;
    expect(deadlineIn("en", zone, "2027-02-19")).toBe("February 20, 4:59 a.m.");
    expect(deadlineIn("en", zone, "2027-04-16")).toBe("April 17, 3:59 a.m.");
  });

  it("read on each country's own clock", () => {
    expect(deadlineIn("en", "Asia/Kolkata", "2027-02-19")).toBe("February 20, 10:29 a.m.");
    expect(deadlineIn("en", "Asia/Kolkata", "2027-04-16")).toBe("April 17, 9:29 a.m.");
    expect(deadlineIn("en", "Africa/Nairobi", "2027-02-19")).toBe("February 20, 7:59 a.m.");
    expect(deadlineIn("fr", "Africa/Algiers", "2027-02-19")).toBe("20 février, 5 h 59");
    expect(dayIn("fr", "2027-03-06")).toBe("6 mars");
    expect(dayIn("fr", "2027-05-01")).toBe("1er mai");
  });
});

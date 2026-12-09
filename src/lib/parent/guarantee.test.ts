import { describe, expect, it } from "vitest";
import { guaranteeFor } from "./guarantee";

describe("guaranteeFor", () => {
  it("covers only the Cohort and Private plans", () => {
    expect(guaranteeFor(null, 1200, null)).toBeNull();
    expect(guaranteeFor("practice", 1200, null)).toBeNull();
    expect(guaranteeFor("group", 1200, null)?.plan).toBe("Cohort");
    expect(guaranteeFor("private-20", 1200, null)?.plan).toBe("Private");
  });

  it("asks for the target of the starting score and the plan", () => {
    const low = guaranteeFor("private-20", 1190, 1400);
    expect(low).toMatchObject({
      baseline: 1190,
      needed: 200,
      target: 1390,
      gained: 210,
      none: false,
      met: true,
    });
    const cohort = guaranteeFor("cohort", 1400, 1430);
    expect(cohort).toMatchObject({ needed: 80, target: 1480, gained: 30, met: false });
  });

  it("gives Private 10 the cohort's numbers", () => {
    expect(guaranteeFor("private-10", 1190, null)).toMatchObject({ needed: 160 });
    expect(guaranteeFor("private-20", 1190, null)).toMatchObject({ needed: 200 });
    expect(guaranteeFor("private", 1250, null)).toMatchObject({ needed: 160 });
  });

  it("never gives back a negative gain", () => {
    expect(guaranteeFor("cohort", 1200, 1150)).toMatchObject({ gained: 0, target: 1360 });
  });

  it("carries no guarantee from a 1460 start", () => {
    expect(guaranteeFor("private-20", 1460, 1520)).toMatchObject({
      baseline: 1460,
      needed: null,
      target: null,
      none: true,
      met: false,
    });
    expect(guaranteeFor("cohort", 1450, null)).toMatchObject({ needed: 40, none: false });
  });

  it("waits for the official start, whatever practice says", () => {
    expect(guaranteeFor("private", null, 1300)).toMatchObject({
      baseline: null,
      needed: null,
      none: false,
      met: false,
    });
  });
});

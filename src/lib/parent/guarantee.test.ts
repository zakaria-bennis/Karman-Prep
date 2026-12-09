import { describe, expect, it } from "vitest";
import { guaranteeFor, roadOf } from "./guarantee";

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
      none: false,
      predicted: 1400,
    });
    const cohort = guaranteeFor("cohort", 1400, 1430);
    expect(cohort).toMatchObject({ needed: 80, target: 1480, predicted: 1430 });
  });

  it("gives Private 10 the cohort's numbers", () => {
    expect(guaranteeFor("private-10", 1190, null)).toMatchObject({ needed: 160 });
    expect(guaranteeFor("private-20", 1190, null)).toMatchObject({ needed: 200 });
    expect(guaranteeFor("private", 1250, null)).toMatchObject({ needed: 160 });
  });

  it("never calls a prediction a gain or a met target", () => {
    const status = guaranteeFor("private-20", 1190, 1500)!;
    expect(status).toMatchObject({ predicted: 1500, target: 1390 });
    expect(Object.keys(status)).not.toContain("met");
    expect(Object.keys(status)).not.toContain("gained");
  });

  it("carries no guarantee from a 1460 start", () => {
    expect(guaranteeFor("private-20", 1460, 1520)).toMatchObject({
      baseline: 1460,
      needed: null,
      target: null,
      none: true,
    });
    expect(guaranteeFor("cohort", 1450, null)).toMatchObject({ needed: 40, none: false });
  });

  it("waits for the official start, whatever practice says", () => {
    expect(guaranteeFor("private", null, 1300)).toMatchObject({
      baseline: null,
      needed: null,
      none: false,
      predicted: 1300,
    });
  });
});

describe("roadOf", () => {
  it("draws a bar only when the saved start and its target are both real numbers", () => {
    expect(roadOf({ baseline: 1180, target: 1340 })).toEqual({ start: 1180, target: 1340 });
    // no official start: no bar, whatever else is known
    expect(roadOf({ baseline: null, target: null })).toBeNull();
    // a start with no points target (too high for one): no bar to an invented end
    expect(roadOf({ baseline: 1480, target: null })).toBeNull();
    expect(roadOf(null)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { goalStart } from "./shared";

describe("where the goal wheel opens", () => {
  it("opens 200 above the score the student gave", () => {
    expect(goalStart(1090)).toBe(1290);
    expect(goalStart(1550)).toBe(1600);
  });

  it("opens mid-scale for a student with no SAT yet, never at 550", () => {
    expect(goalStart(null)).toBe(1200);
  });
});

import { describe, expect, it } from "vitest";
import { CHECKOUT_NOTICES, noticeOf, withNotice } from "./notices";

describe("LOW D: a ?said= code", () => {
  it("is a notice only when it is one of ours", () => {
    expect(noticeOf("cohort-hours")).toBe(CHECKOUT_NOTICES["cohort-hours"]);
    expect(noticeOf("sat-date-parent")).toMatch(/your student's SAT date/);
    expect(noticeOf("nonsense")).toBeNull();
    expect(noticeOf(null)).toBeNull();
    expect(noticeOf("")).toBeNull();
  });

  it("never reads an inherited key (?said=__proto__ used to crash the page)", () => {
    for (const code of ["__proto__", "toString", "constructor", "hasOwnProperty"])
      expect(noticeOf(code)).toBeNull();
  });

  it("adds itself to a path with or without a query", () => {
    expect(withNotice("/a", "sat-date")).toBe("/a?said=sat-date");
    expect(withNotice("/a?b=1", "sat-date")).toBe("/a?b=1&said=sat-date");
  });
});

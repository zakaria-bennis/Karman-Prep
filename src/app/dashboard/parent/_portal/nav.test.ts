import { describe, expect, it } from "vitest";
import { NO_STANDING } from "@/lib/pro-guarantee/rules";
import { barOf, railOf } from "./nav";

// the facts railOf reads, for a child with no tutor, no notes and no daily report unless set
const child = (over: Partial<Parameters<typeof railOf>[0] & object> = {}) => ({
  guaranteed: false,
  pro: null,
  private: false,
  tutor: null,
  notes: [],
  daily: false,
  ...over,
});

describe("the parent menu", () => {
  it("shows the Guarantee page for a child on the Pro guarantee", () => {
    expect(railOf(child({ pro: NO_STANDING }))).toContain("guarantee");
    expect(railOf(child())).not.toContain("guarantee");
  });

  it("shows the Guarantee page for a guaranteed child", () => {
    expect(railOf(child({ guaranteed: true }))).toContain("guarantee");
  });

  it("shows Schedule for a Private child (who is also guaranteed)", () => {
    const rail = railOf(child({ guaranteed: true, private: true }));
    expect(rail).toContain("schedule");
    expect(rail).toContain("guarantee");
  });

  it("gives a Cohort child the Guarantee without Schedule", () => {
    const rail = railOf(child({ guaranteed: true }));
    expect(rail).toEqual(["home", "progress", "guarantee", "chat", "account"]);
    expect(rail).not.toContain("schedule");
  });

  it("gives a Free child neither", () => {
    const rail = railOf(child());
    expect(rail).toEqual(["home", "progress", "account"]);
  });

  it("drops the Guarantee from a phone's five-item bar for a Private family, never Schedule", () => {
    const bar = barOf(child({ guaranteed: true, private: true }));
    expect(bar).toHaveLength(5);
    expect(bar).toContain("schedule");
    expect(bar).not.toContain("guarantee");
  });

  it("shows only Home and Account before a child is linked", () => {
    expect(railOf(null)).toEqual(["home", "account"]);
  });
});

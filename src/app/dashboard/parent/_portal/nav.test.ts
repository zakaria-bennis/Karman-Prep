import { describe, expect, it } from "vitest";
import type { ChildView } from "@/lib/parent/view";
import { NO_STANDING } from "@/lib/pro-guarantee/rules";
import { barOf, pageOf, railOf } from "./nav";

// the facts railOf reads, for a child with no tutor, no notes and no daily report unless set
const child = (over: Partial<Parameters<typeof railOf>[0] & object> = {}) => ({
  guaranteed: false,
  promise: null,
  pro: null,
  private: false,
  tutor: null,
  notes: [],
  daily: false,
  upcoming: [],
  past: [],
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

  it("keeps the Guarantee page once the plan has ended, for the claim and the email that answers it", () => {
    const ended = child({ promise: { state: "on-track", requirements: [], missing: [] } });
    expect(railOf(ended)).toEqual(["home", "progress", "guarantee", "account"]);
    expect(pageOf("guarantee", ended)).toBe("guarantee");
  });

  it("shows Schedule for every taught plan: a Private child's sessions, a Cohort child's classes", () => {
    for (const plan of [{ guaranteed: true, private: true }, { guaranteed: true }])
      expect(railOf(child({ ...plan, daily: true }))).toEqual([
        "home",
        "progress",
        "guarantee",
        "schedule",
        "chat",
        "account",
      ]);
  });

  it("shows Schedule to the parent of an outside tutor's student, after the last session too", () => {
    const session = { kind: "1:1", own: true } as ChildView["past"][number];
    expect(railOf(child({ daily: true, upcoming: [session] }))).toContain("schedule");
    expect(railOf(child({ daily: true, past: [session] }))).toContain("schedule");
    expect(railOf(child({ daily: true }))).not.toContain("schedule");
  });

  it("gives a Pro family Chat, where the answer to what they wrote is read", () => {
    expect(railOf(child({ pro: NO_STANDING, daily: true }))).toEqual([
      "home",
      "progress",
      "guarantee",
      "chat",
      "account",
    ]);
  });

  it("gives a Free child Home, Progress and Account", () => {
    expect(railOf(child())).toEqual(["home", "progress", "account"]);
  });

  it("drops the Guarantee from a phone's five-item bar for a taught family, never Schedule", () => {
    const bar = barOf(child({ guaranteed: true, daily: true }));
    expect(bar).toEqual(["home", "progress", "schedule", "chat", "account"]);
  });

  it("shows only Home and Account before a child is linked", () => {
    expect(railOf(null)).toEqual(["home", "account"]);
  });
});

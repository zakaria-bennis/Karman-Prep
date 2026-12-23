// The status an outside tutor writes to a student's parents: what the tutor says they taught, the
// homework ticked with it, and what the student's own record shows. Invented names only.
import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { coveredSkills, draftCodeStatus, homeworkFor, offeredSkills, startOf } from "./code-status";
import { skillTitle } from "./status";
import type { StudentView } from "./types";

const [A, B, C] = SKILLS72.map((k) => k.name);
const view = {
  first: "Leo",
  student: { days: 3, sittings: [] },
  exam: null,
  plan: [
    { skill: A, why: "", covered: true },
    { skill: B, why: "", covered: false },
  ],
  findings: {
    teach: [
      { name: B, missed: 3, of: 8 },
      { name: C, missed: 2, of: 5 },
    ],
    habit: null,
    answers: 60,
  },
  homework: [{ title: `Practice: ${B}`, state: "open", doneAt: null, mine: true }],
  last: null,
  testDate: null,
} as unknown as StudentView;
const at = { day: "2026-12-05", time: "16:30", minutes: 60 };
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const session = (taught: string[], homework: string[] = []) => ({
  start: startOf(at)!,
  minutes: 60,
  zone: ZONE,
  taught,
  homework,
});

describe("an outside tutor's status", () => {
  it("names what was taught, how, what comes next and the homework set with it", () => {
    const s = draftCodeStatus(view, session([A], [A]), "Priya Shah");
    expect(s.subject).toBe("Leo Status (12/5)");
    expect(s.text).toContain("4:30–5:30 PM");
    expect(s.text).toContain(`we covered ${skillTitle(A)}, `);
    expect(s.text).toContain(`${skillTitle(B)} and ${skillTitle(C)} remains the priority`);
    expect(s.text).toContain(`a practice set on ${skillTitle(A)} in the Karman portal, due `);
    expect(s.text).toContain(`The earlier homework on ${skillTitle(B)} is still open.`);
    expect(s.text.endsWith("Priya Shah")).toBe(true);
  });

  it("ignores a skill that is not one of the 72", () => {
    const s = draftCodeStatus(view, session(["Juggling"], ["Juggling"]), "Priya Shah");
    expect(s.text).not.toContain("Juggling");
  });

  it("waits for a real day and time", () => {
    expect(startOf({ ...at, day: "" })).toBeNull();
    expect(startOf({ ...at, time: "" })).toBeNull();
  });

  it("offers the plan first, then what is worth teaching, and ticks what was covered", () => {
    expect(offeredSkills(view)).toEqual([A, B, C]);
    expect(coveredSkills(view)).toEqual([A]);
  });

  it("offers homework on what was taught, never what is already set", () => {
    const { offered, picks } = homeworkFor(view, [A, B]);
    expect(offered.map((p) => p.skill)).toEqual([A]);
    expect(picks).toEqual([A]);
  });
});

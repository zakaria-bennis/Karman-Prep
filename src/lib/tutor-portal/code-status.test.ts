// The status an outside tutor writes to a student's parents: it names only what the tutor says they
// taught, and only homework they set that is still open. Invented names only.
import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { coveredSkills, draftCodeStatus, offeredSkills, openSkills } from "./code-status";
import type { StudentView } from "./types";

const [A, B, C, D] = SKILLS72.map((k) => k.name);
const hw = (title: string, more: Partial<StudentView["homework"][number]> = {}) => ({
  id: title,
  title,
  dueOn: null,
  state: "open" as const,
  doneAt: null,
  mine: true,
  ...more,
});
const view = {
  first: "Leo",
  plan: [
    { skill: A, why: "", covered: true },
    { skill: B, why: "", covered: false },
  ],
  findings: { teach: [{ name: B }, { name: C }], habits: [], answers: 60 },
  homework: [
    hw(A),
    hw(`Practice: ${B}`),
    hw("Exam 4"),
    hw(C, { state: "done" }),
    hw(D, { mine: false }),
  ],
} as unknown as StudentView;
const at = { day: "2026-12-05", time: "16:30", minutes: 60 };
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

describe("an outside tutor's status", () => {
  it("names what was taught, what comes next and the homework still open", () => {
    const s = draftCodeStatus(view, at, [A], "Priya Shah", ZONE)!;
    expect(s.subject).toBe("Leo Status (12/5)");
    expect(s.text).toContain("Saturday, December 5, 4:30-5:30 PM");
    expect(s.text).toContain(`Leo worked on ${A},`);
    expect(s.text).toContain(`${B} and ${C} remains the priority`);
    expect(s.text).toContain(`practice sets on ${A} and ${B}`);
    expect(s.text).not.toContain("Exam 4");
    expect(s.text.endsWith("Priya Shah")).toBe(true);
  });

  it("claims no skill when none is ticked", () => {
    const s = draftCodeStatus(view, at, [], "Priya Shah", ZONE)!;
    expect(s.text).toContain("Leo worked through SAT practice with Priya Shah.");
    expect(s.text).not.toContain(C);
  });

  it("waits for a real day and time", () => {
    expect(draftCodeStatus(view, { ...at, day: "" }, [A], "Priya Shah", ZONE)).toBeNull();
    expect(draftCodeStatus(view, { ...at, time: "" }, [A], "Priya Shah", ZONE)).toBeNull();
  });

  it("offers the plan first, then what is worth teaching, and ticks what was covered", () => {
    expect(offeredSkills(view)).toEqual([A, B, C]);
    expect(coveredSkills(view)).toEqual([A]);
    expect(openSkills(view)).toEqual([A, B]);
  });
});

// The status an outside tutor writes to a student's parents: what Zoom's transcript says was taught, the
// homework ticked with it, and what the student's own record shows. Invented names only.
import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { draftCodeStatus, homeworkFor, startOf } from "./code-status";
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
  it("names what was taught, what comes next and the homework set with it", () => {
    const s = draftCodeStatus(view, session([A], [A]), "Priya Shah");
    expect(s.subject).toBe("Leo Status (12/5)");
    expect(s.text).toContain("4:30–5:30 PM");
    expect(s.text).toContain(`we covered ${skillTitle(A)}.`);
    expect(s.text).toContain(`${skillTitle(B)} and ${skillTitle(C)} remains the priority`);
    expect(s.text).toContain(`a practice set on ${skillTitle(A)} in the Karman portal, due `);
    expect(s.text).toContain(`The earlier homework on ${skillTitle(B)} is still open.`);
    expect(s.text.endsWith("Priya Shah")).toBe(true);
  });

  it("ignores a skill that is not on the list", () => {
    const s = draftCodeStatus(view, session(["Juggling"], ["Juggling"]), "Priya Shah");
    expect(s.text).not.toContain("Juggling");
  });

  it("waits for a real day and time", () => {
    expect(startOf({ ...at, day: "" })).toBeNull();
    expect(startOf({ ...at, time: "" })).toBeNull();
    expect(startOf({ ...at, day: "", time: "" })).toBeNull();
  });

  it("says no time when it is about no session", () => {
    const s = draftCodeStatus(view, { ...session([], [A]), start: null }, "Priya Shah");
    expect(s.text).not.toContain("Session Duration");
    expect(s.text).not.toMatch(/\d(:\d\d)? [AP]M/);
    expect(s.text).toContain(`a practice set on ${skillTitle(A)}`);
  });

  it("offers homework on what was taught, never what is already set", () => {
    const { offered, picks } = homeworkFor(view, [A, B]);
    expect(offered.map((p) => p.skill)).toEqual([A]);
    expect(picks).toEqual([A]);
  });
});

it("names the homework's day and the sessions' by the family's clock", () => {
  const evening = {
    ...view,
    code: { next: { id: "n1", start: "2027-01-06T01:00:00Z", end: "2027-01-06T02:00:00Z" } },
  } as StudentView;
  const at = { ...session([A], [A]), zone: "Asia/Kolkata" };
  const now = Date.parse("2027-01-03T23:00:00Z");
  const { text } = draftCodeStatus(evening, at, "Priya Shah", now);
  expect(text).toContain("due Wednesday, January 6");
  expect(text).toContain("scheduled for Wednesday, January 6, from 6:30 to 7:30 AM.");
  // a tutor to the east: for the family that session is still the evening before
  const west = draftCodeStatus(evening, { ...at, zone: "America/Chicago" }, "Priya Shah", now).text;
  expect(west).toContain("due Tuesday, January 5");
  expect(west).toContain("scheduled for Tuesday, January 5, from 7 to 8 PM.");
});

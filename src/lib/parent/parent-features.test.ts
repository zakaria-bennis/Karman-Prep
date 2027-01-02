import { drawMail } from "@/lib/mail/mail";
import { describe, expect, it, vi } from "vitest";
import { changeLabel, noteTimeline, sendMessageInput, weekStats } from "./messages-model";
import {
  isAlertTick,
  pickAlerts,
  runParentAlerts,
  type AlertDeps,
  type AlertLink,
} from "./alerts-run";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn() }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
import { homeworkGlance } from "./server";

const ID = "00000000-0000-4000-8000-000000000001";
const ans = (at: string, correct: boolean, skillId = "s1") =>
  ({ at, correct, skillId }) as unknown as Parameters<typeof weekStats>[0][number];

describe("messages model", () => {
  it("needs a session to miss or move one, not to ask a question", () => {
    expect(
      sendMessageInput.safeParse({ studentId: ID, to: "support", kind: "miss_class", body: "Sick" })
        .success
    ).toBe(false);
    expect(
      sendMessageInput.safeParse({
        studentId: ID,
        to: "support",
        kind: "message",
        body: " Hi \r\n",
      }).data?.body
    ).toBe("Hi");
    expect(
      sendMessageInput.safeParse({ studentId: ID, to: "support", kind: "message", body: "   " })
        .success
    ).toBe(false);
  });

  it("counts a week of practice and compares each note with the one before", () => {
    const answers = [
      ans("2026-11-10T12:00:00Z", true),
      ans("2026-11-10T13:00:00Z", false, "s2"),
      ans("2026-11-03T12:00:00Z", false),
    ];
    expect(weekStats(answers, "2026-11-11T00:00:00Z")).toEqual({
      answered: 2,
      correct: 1,
      accuracy: 50,
      skills: 2,
      activeDays: 1,
    });
    const notes = noteTimeline(
      [
        { id: "a", from: "Sam", body: "Week 1", at: "2026-11-04T00:00:00Z" },
        { id: "b", from: "Sam", body: "Week 2", at: "2026-11-11T00:00:00Z" },
      ],
      answers
    );
    expect(notes.map((n) => n.id)).toEqual(["b", "a"]);
    expect(notes[0].accuracyChange).toBe(50);
    expect(notes[0].answeredChange).toBe(1);
    expect(notes[1].answeredChange).toBeNull();
    expect(changeLabel(0, "pts")).toBe("No change");
    expect(changeLabel(-3, "pts")).toBe("−3 pts");
  });
});

describe("parent alerts", () => {
  const link: AlertLink = {
    parentUserId: "p",
    parentEmail: "parent@example.invalid",
    parentFirstName: "Pat",
    student: { id: "s", clerkId: "c", firstName: "Maya", name: "Maya Example" },
  };
  const now = new Date("2026-11-12T15:02:00Z");
  const facts = {
    lateHomework: [
      { title: "Algebra set", dueOn: "2026-11-11" },
      { title: "Old set", dueOn: "2026-10-01" },
    ],
    missedSessions: [{ id: "x", kind: "1:1", startsAt: "2026-11-11T22:00:00Z" }],
  };

  it("alerts only on fresh facts, as the parent chose", () => {
    const all = pickAlerts(link, facts, { lateHomework: true, missedSession: true }, now);
    expect(all.map((a) => a.kind)).toEqual(["late_homework", "missed_session"]);
    expect(pickAlerts(link, facts, { lateHomework: false, missedSession: false }, now)).toEqual([]);
    expect(isAlertTick(new Date("2026-11-12T15:30:00Z"))).toBe(false);
  });

  it("a missed private session says the hour is used, and a missed class how it is made up", () => {
    const at = (kind: string) =>
      pickAlerts(
        { ...link, student: { ...link.student, timeZone: "Asia/Dubai" } },
        { lateHomework: [], missedSessions: [{ ...facts.missedSessions[0], kind }] },
        { lateHomework: false, missedSession: true },
        now
      ).map((a) => drawMail(a.mail).text)[0];
    const session = at("1:1");
    expect(session).toContain("the hour counts as used");
    expect(session).toContain("page=chat");
    // 2 am on the 12th in Dubai, still the 11th in Chicago
    expect(session).toContain("Thursday, November 12");
    const group = at("class");
    expect(group).toContain("One missed class can be made up");
    expect(group).not.toMatch(/new time|hour/);
  });

  it("homework due today is not late while it is still today where the student is", () => {
    // 8 pm on November 12 in Chicago, already November 13 in UTC
    const evening = new Date("2026-11-13T02:00:00Z");
    const due = { title: "Algebra set", dueOn: "2026-11-12" };
    const prefs = { lateHomework: true, missedSession: false };
    const alerts = (timeZone: string | null, at: Date) =>
      pickAlerts(
        { ...link, student: { ...link.student, timeZone } },
        { lateHomework: [due], missedSessions: [] },
        prefs,
        at
      ).length;
    expect(alerts("America/Chicago", evening)).toBe(0);
    expect(alerts(null, evening)).toBe(0);
    // over in Nairobi, and over in Chicago after midnight there
    expect(alerts("Africa/Nairobi", evening)).toBe(1);
    expect(alerts("America/Chicago", new Date("2026-11-13T06:30:00Z"))).toBe(1);

    const glance = (timeZone: string | null, at: Date) =>
      homeworkGlance([{ ...due, done: false }], at, timeZone);
    expect(glance("America/Chicago", evening)).toMatchObject({ late: 0, dueThisWeek: 1 });
    expect(glance("Africa/Nairobi", evening)).toMatchObject({ late: 1, dueThisWeek: 0 });
  });

  it("is a dry run that writes and sends nothing unless PARENT_ALERTS=on", async () => {
    const calls: string[] = [];
    const deps: AlertDeps = {
      loadLinks: async () => [link],
      loadPrefs: async () => ({ lateHomework: true, missedSession: true }),
      loadFacts: async () => facts,
      claim: async (_, key) => (calls.push(`claim:${key}`), !key.startsWith("session")),
      send: async (_, a) => void calls.push(`send:${a.kind}`),
      markSent: async () => undefined,
      log: () => undefined,
    };
    const dry = await runParentAlerts(deps, now, {});
    expect(dry).toMatchObject({ mode: "dry-run", alerts: 2, sent: 0 });
    expect(calls).toEqual([]);
    const live = await runParentAlerts(deps, now, { PARENT_ALERTS: "on" });
    expect(live).toMatchObject({ mode: "send", sent: 1, alreadySent: 1 });
    expect(calls).toContain("send:late_homework");
    expect(calls).not.toContain("send:missed_session");
  });
});

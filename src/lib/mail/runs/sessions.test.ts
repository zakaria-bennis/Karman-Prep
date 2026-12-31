// The news of an outside tutor's own sessions: one email a press, never about one taken back, only while the student is
// on their code, to each parent once. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans/class-seat", () => ({ closedClassSeats: async () => new Set() }));

import type { Run } from "./kit";
import { drawMail } from "../mail";
import * as sessions from "./sessions";

const NOW = new Date("2027-01-04T18:00:00.000Z");
const min = (n: number) => new Date(NOW.getTime() + n * 60_000).toISOString();
const DAY = 24 * 60;
const user = (id: string, first: string, time_zone: string | null, role = "student") => ({
  id,
  clerk_id: `c-${id}`,
  email: `${id}@example.invalid`,
  first_name: first,
  last_name: "Test",
  role,
  time_zone,
  goal_sat_score: null,
  created_at: min(-90 * DAY),
});
let n = 0;
const session = (more: object) => ({
  id: `s${++n}`,
  tutor_user_id: "priya",
  student_user_id: "leo",
  starts_at: min(2 * DAY),
  minutes: 60,
  join_url: "https://zoom.example.invalid/1",
  created_at: min(-20 * DAY),
  canceled_at: null,
  no_show_at: null,
  ...more,
});
const run = (own: object[], tutor = "priya"): Run => ({
  now: NOW,
  since: min(-DAY),
  db: memorySupabase({
    users: [
      user("leo", "Leo", "America/New_York"),
      user("dana", "Dana", "America/Los_Angeles", "parent"),
      user("priya", "Priya", "America/Chicago", "tutor"),
      user("omar", "Omar", "America/Chicago", "tutor"),
    ],
    parent_student_links: [{ parent_user_id: "dana", student_user_id: "leo" }],
    tutor_affiliates: [
      { id: "a-priya", tutor_user_id: "priya" },
      { id: "a-omar", tutor_user_id: "omar" },
    ],
    tutor_affiliate_redemptions: [
      {
        student_user_id: "leo",
        affiliate_id: `a-${tutor}`,
        parent_email: "Sam@example.invalid",
        removed_at: null,
      },
    ],
    tutor_own_sessions: own as Record<string, unknown>[],
  }).client as unknown as Run["db"],
});
const words = (d: { mail: Parameters<typeof drawMail>[0] }) => drawMail(d.mail).text;

beforeEach(() => void (n = 0));

describe("sessions an outside tutor adds", () => {
  const set = min(-15);
  const weekly = [0, 7, 14].map((d) => session({ created_at: set, starts_at: min((2 + d) * DAY) }));

  it("tells the student once about every week set at once, with replies to the tutor", async () => {
    const [one, ...more] = await sessions.studentOwnAdded(run(weekly));
    expect(more).toEqual([]);
    expect(one).toMatchObject({ to: "leo@example.invalid", replyTo: "priya@example.invalid" });
    expect(one.mail.subject).toBe("Your session with Priya Test: Wednesday, January 6");
    expect(words(one)).toContain(
      "It's every week, 3 sessions in all. The last one is Wednesday, January 20."
    );
    expect(words(one)).toContain("1:00 to 2:00 PM");
  });

  it("tells every parent once: by account in their own time, and by the address the tutor saved", async () => {
    const due = await sessions.parentOwnAdded(run(weekly));
    expect(due.map((d) => [d.to, d.userId])).toEqual([
      ["dana@example.invalid", "dana"],
      ["sam@example.invalid", null],
    ]);
    expect(words(due[0])).toContain("10:00 to 11:00 AM");
    // not known: the student's, and it says which
    expect(words(due[1])).toContain("1:00 to 2:00 PM EST");
  });

  it("waits until the press has settled, and leaves out what was taken back or is over", async () => {
    const say = async (more: object) =>
      (await sessions.studentOwnAdded(run([session(more)]))).length;
    expect(await say({ created_at: min(-5) })).toBe(0);
    expect(await say({ created_at: set, canceled_at: min(-1) })).toBe(0);
    expect(await say({ created_at: set, starts_at: min(-60) })).toBe(0);
    expect(await say({ created_at: set })).toBe(1);
  });

  it("says nothing of a student who is on another tutor's code now", async () => {
    expect(await sessions.studentOwnAdded(run(weekly, "omar"))).toEqual([]);
  });

  it("writes to one student at most five times a day", async () => {
    const many = Array.from({ length: 9 }, (_, i) => session({ created_at: min(-20 - i) }));
    expect(await sessions.studentOwnAdded(run(many))).toHaveLength(5);
  });
});

describe("sessions an outside tutor cancels", () => {
  it("says it and the weeks after it in one email", async () => {
    const canceled_at = min(-3);
    const gone = [0, 7].map((d) => session({ canceled_at, starts_at: min((2 + d) * DAY) }));
    const [one, ...more] = await sessions.studentOwnCanceled(run(gone));
    expect(more).toEqual([]);
    expect(one.mail.subject).toBe("Canceled from Wednesday, January 6 with Priya Test");
    expect(words(one)).toContain("The session after it is canceled too.");
  });

  it("says nothing of one that was over, or never told of", async () => {
    const say = async (more: object) =>
      (await sessions.studentOwnCanceled(run([session({ canceled_at: min(-3), ...more })]))).length;
    expect(await say({ starts_at: min(-60) })).toBe(0);
    expect(await say({ created_at: min(-8) })).toBe(0);
    expect(await say({})).toBe(1);
  });
});

describe("a session nobody came to", () => {
  it("is told once the tutor has had time to take it back", async () => {
    const held = { starts_at: min(-120) };
    const say = (more: object) => sessions.parentOwnMissed(run([session({ ...held, ...more })]));
    expect(await say({ no_show_at: min(-5) })).toEqual([]);
    const due = await say({ no_show_at: min(-15) });
    expect(due[0].mail.subject).toBe("Leo missed the session with Priya Test");
    expect(due).toHaveLength(2);
  });
});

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
const run = (
  own: object[],
  tutor = "priya",
  { log = [], reminded = [], ...more }: Record<string, never[]> = {},
  now = NOW
): Run => ({
  now,
  since: new Date(now.getTime() - DAY * 60_000).toISOString(),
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
    mail_log: log,
    session_reminder_log: reminded,
    ...more,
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

  it("doesn't wait with one that is about to start, and still says it once it has", async () => {
    const say = async (created: number, starts: number) =>
      (
        await sessions.studentOwnAdded(
          run([session({ created_at: min(created), starts_at: min(starts) })])
        )
      ).length;
    expect(await say(-2, 20)).toBe(1);
    expect(await say(-8, -3)).toBe(1);
    expect(await say(-2, 45)).toBe(0);
    expect(await say(-75, -65)).toBe(0);
  });

  it("leaves out one whose move they were told of: that email gave its new time", async () => {
    const log = [{ key: "own-moved:s1" }] as never[];
    const [one] = await sessions.studentOwnAdded(run(weekly, "priya", { log }));
    expect(one.mail.subject).toContain("Wednesday, January 13");
    expect(
      await sessions.studentOwnAdded(
        run([session({ id: "s1", created_at: set })], "priya", { log })
      )
    ).toEqual([]);
  });

  it("says nothing of a student who is on another tutor's code now", async () => {
    expect(await sessions.studentOwnAdded(run(weekly, "omar"))).toEqual([]);
  });

  it("writes about every one in a full week set one by one, and stops at twenty in a day", async () => {
    const many = Array.from({ length: 24 }, (_, i) => session({ created_at: min(-20 - i) }));
    expect(await sessions.studentOwnAdded(run(many.slice(0, 12)))).toHaveLength(12);
    const due = await sessions.studentOwnAdded(run(many));
    expect(due).toHaveLength(20);
    // the rest are dropped, not kept for when the first ones are a day old
    const next = new Date(NOW.getTime() + (DAY - 39) * 60_000);
    const later = await sessions.studentOwnAdded(run(many, "priya", {}, next));
    const sent = new Set(due.map((d) => d.about));
    expect(later.length).toBeGreaterThan(0);
    expect(later.filter((d) => !sent.has(d.about))).toEqual([]);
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

describe("one canceled right after it was added", () => {
  const gone = () => [
    session({ created_at: min(-12), canceled_at: min(-3) }),
    session({ created_at: min(-12), canceled_at: min(-4), starts_at: min(3 * DAY) }),
  ];
  const say = async (more: object) =>
    (await sessions.parentOwnCanceled(run(gone(), "priya", more as never))).length;

  it("is told when they heard of it already, by a move or a reminder", async () => {
    expect(await say({})).toBe(0);
    n = 0;
    expect(await say({ log: [{ key: "own-moved:s1" }] })).toBe(2);
    n = 0;
    expect(await say({ reminded: [{ item: "own:s2" }] })).toBe(2);
    n = 0;
    expect(await say({ log: [{ key: "own-moved:other" }] })).toBe(0);
    n = 0;
    // it was about to start, so "it is set" went out at once
    const key = `parent/own-added:leo:${min(-12)}:dana`;
    expect(await say({ log: [{ key, status: "sent" }] })).toBe(4);
    n = 0;
    expect(await say({ log: [{ key, status: "failed" }] })).toBe(0);
  });
});

describe("a session nobody came to", () => {
  it("is one email for the session, though it was taken back and marked again", async () => {
    const say = (no_show_at: string) => {
      n = 0;
      return sessions.studentOwnMissed(run([session({ starts_at: min(-300), no_show_at })]));
    };
    const [first] = await say(min(-200));
    const [again] = await say(min(-20));
    expect(again.about).toBe(first.about);
  });

  it("is told once the tutor has had time to take it back", async () => {
    const held = { starts_at: min(-120) };
    const say = (more: object) => sessions.parentOwnMissed(run([session({ ...held, ...more })]));
    expect(await say({ no_show_at: min(-5) })).toEqual([]);
    const due = await say({ no_show_at: min(-15) });
    expect(due[0].mail.subject).toBe("Leo missed the session with Priya Test");
    expect(due).toHaveLength(2);
  });
});

describe("a class the student missed", () => {
  const due = async (endedDaysAgo: number) => {
    const end = min(-endedDaysAgo * DAY - 60);
    const of = {
      class_attendance: [
        { student_user_id: "leo", session_id: "c1", present: false, marked_at: min(-30) },
      ],
      sessions: [
        {
          id: "c1",
          cohort_id: "g1",
          tutor_id: "priya",
          status: "completed",
          scheduled_start: new Date(Date.parse(end) - 3_600_000).toISOString(),
          scheduled_end: end,
        },
      ],
    };
    return (await sessions.missedClass(run([], "priya", of as never))).length;
  };
  it("is news for two days, whenever the marks are made", async () => {
    expect(await due(0)).toBe(1);
    expect(await due(1)).toBe(1);
    expect(await due(2)).toBe(0);
    expect(await due(9)).toBe(0);
  });
});

describe("canceled and set again", () => {
  const FRI = min(4 * DAY);
  const gone = (more = {}) => session({ starts_at: FRI, canceled_at: min(-20), ...more });
  const canceled = (own: object[]) => sessions.studentOwnCanceled(run(own));

  it("at the same time, is no cancel, whichever email goes first", async () => {
    const back = session({ starts_at: FRI, created_at: min(-15) });
    expect(await canceled([gone(), back])).toEqual([]);
    expect(await sessions.studentOwnAdded(run([gone(), back]))).toHaveLength(1);
    // at another time, both are so
    expect(await canceled([gone(), { ...back, starts_at: min(5 * DAY) }])).toHaveLength(1);
  });

  it("in part, tells only the weeks that are gone", async () => {
    const week = gone({ starts_at: min(11 * DAY) });
    const back = session({ starts_at: FRI, created_at: min(-15) });
    const [due] = await canceled([gone(), week, back]);
    expect(drawMail(due.mail).text).toContain("January 15");
    expect(drawMail(due.mail).text).not.toContain("January 8");
  });

  it("just now, holds the whole cancel, so one taken back is still told", async () => {
    const week = gone({ starts_at: min(11 * DAY) });
    const back = session({ starts_at: FRI, created_at: min(-5) });
    expect(await canceled([gone(), week, back])).toEqual([]);
    const [due] = await canceled([gone(), week, { ...back, canceled_at: min(-1) }]);
    expect(drawMail(due.mail).text).toContain("January 8");
    // and once it has settled, the rest is told
    const [rest] = await canceled([gone(), week, { ...back, created_at: min(-15) }]);
    expect(drawMail(rest.mail).text).not.toContain("January 8");
  });

  it("and canceled again, is one cancel", async () => {
    const twice = session({ starts_at: FRI, created_at: min(-300), canceled_at: min(-10) });
    expect(await canceled([gone({ canceled_at: min(-310) }), twice])).toHaveLength(1);
  });
});

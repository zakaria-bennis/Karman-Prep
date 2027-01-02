// What a Karman tutor hears about a move they asked for, and about a student placed in their class. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ closed: new Set<string>() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/plans/class-seat", () => ({ closedClassSeats: async () => m.closed }));
vi.mock("@/lib/tutor-portal/findings-server", () => ({ loadFindings: async () => null }));
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail } from "../mail";
import type { DueLater, Run } from "./kit";
import { classJoined } from "./people";
import { moveKept, moved } from "./tutor";

const now = new Date("2027-01-04T18:00:00Z");
const person = (id: string, first_name: string) => ({
  id,
  clerk_id: `c_${id}`,
  first_name,
  last_name: null,
  email: `${id}@example.com`,
  time_zone: "America/Chicago",
});
const USERS = [person("t1", "Jordan"), person("s1", "Ana"), person("s2", "Ben")];
const NOW_AT = "2027-01-06T22:00:00Z";
const WAS = "2027-01-05T22:00:00Z";
const booking = (id: string, student_id: string, over: object = {}) => ({
  id,
  tutor_id: "t1",
  student_id,
  cohort_id: null,
  status: "scheduled",
  scheduled_start: NOW_AT,
  scheduled_end: "2027-01-06T23:00:00Z",
  ...over,
});
const run = (tables: Parameters<typeof memorySupabase>[0]) =>
  ({
    db: memorySupabase({ users: USERS, ...tables }).client,
    now,
    since: "2027-01-03T00:00:00Z",
  }) as unknown as Run;

beforeEach(() => m.closed.clear());

it("tells the tutor of a move they asked for, in words that say it was theirs", async () => {
  const change = (id: string, by_tutor: boolean) => ({
    id: `m-${id}`,
    booking_id: id,
    kind: "move",
    by_tutor,
    from_start: WAS,
    created_at: "2027-01-04T17:00:00Z",
  });
  const due = (await moved(
    run({
      bookings: [booking("b1", "s1"), booking("b2", "s2")],
      booking_changes: [change("b1", true), change("b2", false)],
    })
  )) as DueLater[];
  const mails = await Promise.all(due.map((d) => d.write()));
  expect(mails.map((x) => x?.title)).toEqual([
    "Your session with Ana has moved",
    "Ben moved your session",
  ]);
  expect(drawMail(mails[0]!).text).toContain("You asked for another time, and it is moved.");
  expect(drawMail(mails[1]!).text).not.toContain("You asked");
});

it("tells the tutor when a session they asked to move keeps its time, while that is still so", async () => {
  const ask = (id: string, over: object = {}) => ({
    id: `a-${id}`,
    booking_id: id,
    from_start: NOW_AT,
    to_start: "2027-01-07T22:00:00Z",
    outcome: "kept",
    settled_at: "2027-01-04T17:00:00Z",
    ...over,
  });
  const due = await moveKept(
    run({
      bookings: [
        booking("b1", "s1"),
        booking("b2", "s2", { status: "cancelled_by_student" }),
        booking("b3", "s2"),
        booking("b4", "s2"),
      ],
      session_move_asks: [
        ask("b1"),
        ask("b2"),
        ask("b3", { from_start: WAS }), // moved since
        ask("b4", { outcome: null, settled_at: null }),
      ],
    })
  );
  expect(due.map((d) => [d.userId, d.about])).toEqual([["t1", "ask:a-b1"]]);
  const text = drawMail(due[0].mail).text;
  expect(text).toContain("Your session with Ana stays where it is");
  expect(text).toContain("Thursday, January 7");
});

it("tells the tutor of a class when a student is placed in it, not when the seat is closed", async () => {
  const member = (user_id: string, joined_at: string, over: object = {}) => ({
    user_id,
    cohort_id: "c1",
    joined_at,
    left_at: null,
    ...over,
  });
  const tables = {
    cohorts: [{ id: "c1", name: "Sunday class", tutor_user_id: "t1", archived_at: null }],
    cohort_members: [
      member("s1", "2027-01-04T17:00:00Z"),
      member("s2", "2027-01-04T17:00:00Z"),
      member("s2", "2026-12-01T17:00:00Z"),
    ],
  };
  m.closed.add("c_s2");
  const due = await classJoined(run(tables));
  expect(due.map((d) => [d.to, d.mail.title])).toEqual([
    ["t1@example.com", "Ana joined your class"],
  ]);
  expect(drawMail(due[0].mail).text).toContain("/tutor?student=c_s1");
});

// Who hears that a class day moved or was called off, and that nobody hears twice. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown; stats: { requests: number }; reset: () => void },
  sent: [] as { to: string; subject: string }[],
  refuse: "",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.db.client }));
vi.mock("@/lib/mail/send", () => ({
  sendMail: async (to: string, mail: { subject: string }) => {
    if (to === t.refuse) throw new Error("refused");
    t.sent.push({ to, subject: mail.subject });
    return true;
  },
}));

import { tellAllClassNews, tellClassDay, tellPlaced } from "./tell";

const CLASS = "00000000-0000-4000-8000-0000000000c1";
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  email: `${id}@example.invalid`,
  first_name: id,
  time_zone: null,
});
type Row = Record<string, unknown>;
let day: Row;
let tables: Record<string, Row[]>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-03-02T18:00:00Z"), toFake: ["Date"] });
  t.sent = [];
  t.refuse = "";
  day = {
    id: "s1",
    cohort_id: CLASS,
    tutor_id: "theo",
    scheduled_start: "2027-03-04T23:00:00Z",
    scheduled_end: "2027-03-05T00:00:00Z",
    status: "scheduled",
    moved_from: "2027-03-03T23:00:00Z",
    moved_at: "2027-03-02T17:59:00Z",
    called_off_at: null,
  };
  tables = {
    users: [
      ...["maya", "paused", "late"].map((id) => person(id, "student")),
      person("ana", "parent"),
      person("pat", "parent"),
      person("theo", "tutor"),
    ],
    cohort_members: [
      ["maya", "2027-02-20T00:00:00Z"],
      ["paused", "2027-02-20T00:00:00Z"],
      ["late", "2027-03-02T18:00:00Z"],
    ].map(([user_id, joined_at]) => ({ cohort_id: CLASS, user_id, joined_at, left_at: null })),
    parent_student_links: [
      { parent_user_id: "ana", student_user_id: "maya" },
      { parent_user_id: "pat", student_user_id: "paused" },
    ],
    plan_grants: [
      {
        user_id: "c_paused",
        plan_id: "cohort",
        source: "purchase",
        source_ref: "x",
        expires_at: null,
        revoked_at: "2027-02-25T00:00:00Z",
      },
    ],
    cohorts: [{ id: CLASS, name: "Cohort 1200 to 1400", tutor_user_id: "theo" }],
    sessions: [day],
    webhook_events: [],
  };
  t.db = memorySupabase(tables);
});

const to = () => t.sent.map((s) => s.to.split("@")[0]).sort();

it("tells the students in it then, their parents and the tutor, once", async () => {
  await tellClassDay("s1");
  // not one whose seat is closed or their parent, and not one who joined after the move
  expect(to()).toEqual(["ana", "maya", "theo"]);
  expect(t.sent[0].subject).toBe("Your class moved to Thursday, March 4");
  await tellClassDay("s1");
  expect(t.sent).toHaveLength(3);
});

it("tries a refused email again, and only that one", async () => {
  t.refuse = "ana@example.invalid";
  await tellClassDay("s1");
  expect(to()).toEqual(["maya", "theo"]);
  t.refuse = "";
  await tellClassDay("s1");
  expect(to()).toEqual(["ana", "maya", "theo"]);
});

it("says a day is called off, and nothing about one that is over", async () => {
  Object.assign(day, { status: "cancelled", called_off_at: "2027-03-02T17:59:30Z" });
  await tellClassDay("s1");
  expect(t.sent.map((s) => s.subject)).toContain("Your class on Thursday, March 4 is called off");
  t.sent = [];
  vi.setSystemTime(new Date("2027-03-06T18:00:00Z"));
  await tellClassDay("s1");
  expect(t.sent).toEqual([]);
});

it("tells a placed student and their parents once, with the next class day", async () => {
  await tellPlaced(CLASS, "maya");
  await tellPlaced(CLASS, "maya");
  expect(t.sent.map((s) => s.subject).sort()).toEqual([
    "You have a class with theo",
    "maya has a class with theo",
  ]);
  // one who is not in it is told nothing
  await tellPlaced(CLASS, "ana");
  expect(t.sent).toHaveLength(2);
});

it("the hourly look reaches everyone placed in the last day, however many, and asks little for it", async () => {
  tables.sessions.length = 0;
  for (let i = 0; i < 300; i++) {
    const cohort_id = `class-${i % 20}`;
    if (i < 20) tables.cohorts.push({ id: cohort_id, name: cohort_id, tutor_user_id: "theo" });
    tables.users.push(person(`s${i}`, "student"));
    tables.cohort_members.push({
      cohort_id,
      user_id: `s${i}`,
      joined_at: "2027-03-02T12:00:00Z",
      left_at: null,
    });
  }
  // told when they were placed: all but the last
  await tellAllClassNews();
  expect(new Set(to()).size).toBe(301);
  t.sent = [];
  tables.webhook_events.splice(
    tables.webhook_events.findIndex((e) => String(e.external_event_id).endsWith(":s299")),
    1
  );
  t.db.reset();
  await tellAllClassNews();
  expect(to()).toEqual(["s299"]);
  expect(t.db.stats.requests).toBeLessThan(20 * 12);
});

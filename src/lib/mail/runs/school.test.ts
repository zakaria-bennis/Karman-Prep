// A school's emails: a piece of homework is told once, a big school is reached to its end, and what a student reads
// about Free is true for them. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(db.tables).client };
});
import { drawMail } from "../mail";
import { classHanded } from "../school";
import type { Due, Run } from "./kit";
import { schoolEnding, schoolHomework, schoolTimeEnds } from "./school";

const now = new Date("2027-01-20T18:00:00.000Z"); // noon Central
const since = "2027-01-19T18:00:00.000Z";
const at = (time: string) => `2027-01-20T${time}:00+00:00`;
const person = (id: string, role = "student") => ({
  id,
  clerk_id: `user_${id}`,
  email: `${id}@example.com`,
  first_name: id,
  last_name: null,
  role,
  time_zone: "America/Chicago",
  goal_sat_score: null,
  created_at: "2026-12-01T00:00:00.000Z",
});
const seat = (id: string, joined_at = "2026-12-01T00:00:00+00:00") => ({
  id: `seat-${id}`,
  school_id: "s1",
  class_id: "c1",
  student_user_id: id,
  joined_at,
  removed_at: null,
});
const piece = (title: string, created_at: string, over = {}) => ({
  id: title,
  class_id: "c1",
  assigned_by_user_id: "dana",
  title,
  due_on: "2027-01-28",
  created_at,
  cancelled_at: null,
  practice_started_at: null,
  student_user_ids: null,
  ...over,
});
let tables: Record<string, Record<string, unknown>[]>;
const world = (ids: string[], free_until = "2027-06-30") => {
  tables = {
    users: [...ids.map((id) => person(id)), person("dana", "tutor")],
    schools: [{ id: "s1", name: "Lakeside High", free_until, closed_at: null }],
    school_classes: [
      { id: "c1", school_id: "s1", name: "Period 3", archived_at: null, teacher_user_id: "dana" },
    ],
    school_seats: ids.map((id) => seat(id)),
    school_members: [{ school_id: "s1", user_id: "dana", role: "admin" }],
    school_assignments: [],
    mail_log: [],
    subscriptions: [],
    plan_grants: [],
  };
};
const run = (when = now): Run => ({ db: memorySupabase(tables).client as never, now: when, since });
/** As post() keeps it. */
const keep = (mail: string, due: Due[]) => {
  for (const d of due)
    tables.mail_log.push({
      key: `${mail}:${d.about}:${d.userId}`,
      mail,
      user_id: d.userId,
      status: "sent",
      created_at: now.toISOString(),
    });
};
const text = (d: Due) => drawMail(d.mail).text.replace(/\s+/g, " ");
beforeEach(() => world(["kit"]));

it("tells of each piece once, also when the newest is taken off again", async () => {
  tables.school_assignments = [piece("Transitions", at("15:00")), piece("Slope", at("15:05"))];
  const first = await schoolHomework(run());
  expect(first).toHaveLength(1);
  expect(text(first[0])).toMatch(/Transitions.*Slope/);
  keep("student/school-homework", first);
  expect(await schoolHomework(run())).toEqual([]);

  tables.school_assignments[1].cancelled_at = at("16:00");
  expect(await schoolHomework(run())).toEqual([]);

  tables.school_assignments.push(piece("Circles", at("16:10")));
  const next = await schoolHomework(run());
  expect(next).toHaveLength(1);
  expect(text(next[0])).toContain("Circles");
  expect(text(next[0])).not.toMatch(/Transitions|Slope/);
});

it("waits ten minutes after the last piece, and says nothing of what was set before they joined", async () => {
  tables.school_assignments = [piece("Transitions", at("15:00")), piece("Slope", at("17:55"))];
  expect(await schoolHomework(run())).toEqual([]);
  tables.school_seats = [seat("kit", at("17:00"))];
  const due = await schoolHomework(run(new Date("2027-01-20T18:30:00.000Z")));
  expect(due.map(text).join()).toContain("Slope");
  expect(due.map(text).join()).not.toContain("Transitions");
});

it("reaches every one of 600 students, sixty a run, and nobody twice", async () => {
  world(Array.from({ length: 600 }, (_, i) => `kid${String(i).padStart(3, "0")}`));
  tables.school_assignments = [piece("Transitions", at("15:00"))];
  const reached: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    // those told already are not handed over at all: they would use up the run's seconds
    const due = await schoolHomework(run());
    expect(due).toHaveLength(600 - reached.length);
    const sent = due.slice(0, 60);
    keep("student/school-homework", sent);
    reached.push(...sent.map((d) => d.userId!));
  }
  expect(new Set(reached).size).toBe(600);
  expect(await schoolHomework(run())).toEqual([]);
});

it("tells a student of the new questions each time, and sends staff to no one who cannot help", async () => {
  world(["kit", "ada"], "2027-02-10");
  // Ada had a start before: a school's end brings another
  tables.plan_grants = [
    { user_id: "user_ada", source: "school", revoked_at: at("10:00"), fresh_free_at: at("10:00") },
  ];
  db.tables = tables;
  const due = await schoolEnding(run());
  expect(due).toHaveLength(2);
  for (const d of due) {
    expect(text(d)).toContain("moves to the Free plan, with 50 new practice questions.");
    expect(text(d)).toContain("contact your school's IT department");
  }
  const [staff] = await schoolTimeEnds(run());
  expect(text(staff)).toContain("Student accounts then move to the Free plan.");
  expect(text(staff)).not.toContain("new questions");
});

it("is kept only from a student with Pro of their own that is live now", async () => {
  const kids = ["none", "ended", "lapsed-card", "unpaid-tutor", "bought", "pays", "paid-tutor"];
  world(kids, "2027-02-10");
  const grant = (id: string, over: object) => ({
    id: `grant-${id}`,
    user_id: `user_${id}`,
    plan_id: "pro",
    source: "admin",
    source_ref: null,
    sponsor_user_id: null,
    starts_at: "2026-10-01T00:00:00+00:00",
    created_at: "2026-10-01T00:00:00+00:00",
    expires_at: null,
    revoked_at: null,
    fresh_free_at: null,
    ...over,
  });
  const sub = (user_id: string, status: string, plan_id = "pro") => ({
    id: `sub-${user_id}`,
    user_id,
    plan_id,
    status,
    current_period_end: "2027-02-01T00:00:00+00:00",
    created_at: "2026-10-01T00:00:00+00:00",
    trial_end: null,
    canceled_at: null,
    stripe_subscription_id: `stripe-${user_id}`,
  });
  const seatOf = (id: string, tutor: string) =>
    grant(id, { plan_id: "practice", source: "tutor-affiliate", sponsor_user_id: tutor });
  tables.plan_grants = [
    grant("none", { plan_id: "practice", source: "school", source_ref: "s1" }),
    // who is on what goes by the real clock
    grant("ended", { expires_at: "2026-11-01T00:00:00+00:00" }),
    grant("bought", {}),
    seatOf("unpaid-tutor", "user_gone"),
    seatOf("paid-tutor", "user_tutor"),
  ];
  tables.subscriptions = [
    sub("user_lapsed-card", "past_due"),
    sub("user_pays", "active"),
    sub("user_gone", "canceled", "tutor-affiliate"),
    sub("user_tutor", "active", "tutor-affiliate"),
  ];
  db.tables = tables;
  expect((await schoolEnding(run())).map((d) => d.userId)).toEqual([
    "ended",
    "lapsed-card",
    "none",
    "unpaid-tutor",
  ]);
});

it("says a class is new, or came with what is in it, never both", () => {
  const p = { from: "Dana", className: "Period 3", url: "https://example.com" };
  const words = (fresh: boolean) =>
    drawMail(classHanded({ ...p, fresh })).text.replace(/\s+/g, " ");
  expect(words(true)).toContain("Dana created Period 3 and assigned it to you. Students join it");
  expect(words(false)).toContain(
    "Dana assigned Period 3 to you, with its students, homework and results."
  );
  expect(words(true)).not.toContain("homework and results");
});

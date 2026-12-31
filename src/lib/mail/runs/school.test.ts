// A school's emails: a piece of homework is told once, a big school is reached to its end, and what a student reads
// about Free is true for them. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
vi.mock("server-only", () => ({}));
import { drawMail } from "../mail";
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

it("promises new questions only to a student who has not had theirs", async () => {
  world(["kit", "ada"], "2027-02-10");
  tables.plan_grants = [
    { user_id: "user_ada", source: "school", revoked_at: null, fresh_free_at: at("10:00") },
  ];
  const due = await schoolEnding(run());
  const said = Object.fromEntries(due.map((d) => [d.userId, text(d)]));
  expect(said.kit).toContain("you're on the Free plan, with 50 new questions.");
  expect(said.ada).toContain("you're on the Free plan. Your scores");
  const [staff] = await schoolTimeEnds(run());
  expect(text(staff)).toContain("your students move to the Free plan.");
  expect(text(staff)).not.toContain("new questions");
});

it("is not kept from a student whose own plan is over", async () => {
  world(["kit", "ada"], "2027-02-10");
  const own = (id: string, expires_at: string | null) => ({
    user_id: `user_${id}`,
    source: "purchase",
    revoked_at: null,
    expires_at,
    fresh_free_at: null,
  });
  tables.plan_grants = [own("kit", "2027-01-01T00:00:00+00:00"), own("ada", null)];
  expect((await schoolEnding(run())).map((d) => d.userId)).toEqual(["kit"]);
});

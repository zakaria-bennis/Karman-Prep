// Who hears that a student said no to their request, and the founder's own words about a new tutor and a lost class.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail } from "../mail";
import { seatEnded, tutorGiven } from "../people-news";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => null }));
const m = vi.hoisted(() => ({ tutor: new Map<string, string>() }));
vi.mock("@/lib/chat/extras", () => ({
  tutorOf: async (id: string) => (m.tutor.has(id) ? { tutorUuid: m.tutor.get(id) } : null),
}));
vi.mock("@/lib/supabase/queries/chat", () => ({ stillTeaches: async () => false }));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: async () => ({ planId: "free" }) }));
import { nameOf, parentsOf } from "./kit";
import { connected } from "./parent";
import { declined, seatEnds, tutorLost } from "./people";
import { welcomeFree } from "./student";

const person = (id: string, first_name: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  email: `${id}@example.com`,
  first_name,
  last_name: null,
  role,
});
const at = "2026-12-31T06:00:00Z";
const url = "https://karmanprep.com/x";

it("tells the parent whose request was declined, by the name they know, and no one from before", async () => {
  const db = memorySupabase({
    users: [person("mom", "Rachel", "parent"), person("kid", "Maya", "student")],
    student_invites: [
      { id: "1", parent_user_id: "mom", student_label: "Leo", declined_at: at },
      { id: "2", parent_user_id: "mom", student_label: null, declined_at: at },
      { id: "3", parent_user_id: "mom", student_label: "Old", declined_at: "2026-12-01T00:00:00Z" },
      { id: "4", parent_user_id: "mom", student_label: "Open", declined_at: null },
    ],
    parent_invites: [
      { id: "5", student_user_id: "kid", claimed_by_user_id: "mom", declined_at: at },
      // said yes after all
      { id: "6", student_user_id: "kid2", claimed_by_user_id: "mom", declined_at: at },
    ],
    parent_student_links: [{ parent_user_id: "mom", student_user_id: "kid2" }],
  });
  const due = await declined({
    db: db.client as never,
    now: new Date(at),
    since: "2026-12-30T06:00:00Z",
  });
  expect(due.map((d) => [d.to, d.mail.subject])).toEqual([
    ["mom@example.com", "Your link for Leo was declined"],
    ["mom@example.com", "Maya declined your request"],
  ]);
  // the link may have been opened by a brother or sister: it is not told as Leo's own no
  const text = drawMail(due[0].mail).text;
  expect(text).toContain("Someone opened the link you made for Leo on Karman and said no.");
  expect(text).toContain("send Leo a new link from Account");
});

it("says who took over, and that nothing else changes", () => {
  const p = { tutor: "Theo", was: "Elena", url };
  expect(drawMail(tutorGiven({ ...p, student: "Maya" })).text).toContain(
    "Theo has taken over from Elena. Your student's progress and tutoring hours stay the same."
  );
  const own = drawMail(tutorGiven({ ...p, student: null })).text;
  expect(own).toContain("Your progress and tutoring hours stay the same.");
  expect(own).not.toMatch(/Pick a time|A person answers/);
});

it("says what a student taken off a class lost, what is left and what to do", () => {
  const said = drawMail(seatEnded({ by: "Lincoln High School", school: true, url })).text;
  expect(said).toContain(
    "Lincoln High School has removed you from their class. As a result, you have lost access to your Pro membership. All your progress is still saved under the same account."
  );
  expect(said).toMatch(/50 practice questions in total and one full-length practice test/);
  expect(said).toMatch(/contact your school's IT department/);
});

const run = (tables: Parameters<typeof memorySupabase>[0]) => ({
  db: memorySupabase(tables).client as never,
  now: new Date(at),
  since: "2026-12-30T06:00:00Z",
});

it("tells a student who was taken off only when it cost them Pro, and how to come back", async () => {
  const seat = (id: string, student: string, school_id: string, class_id: string) => ({
    id,
    student_user_id: student,
    removed_by_user_id: "teacher",
    removed_at: at,
    school_id,
    class_id,
  });
  const code = (id: string, student: string, affiliate_id: string) => ({
    id,
    student_user_id: student,
    affiliate_id,
    removed_by: "tutor",
    removed_at: at,
  });
  const seatOf = (id: string, source_ref: string, expires_at: string) => ({
    user_id: `c_${id}`,
    source: "school",
    source_ref,
    expires_at,
  });
  const plan = (id: string, canceled_at: string | null) => ({
    user_id: `c_${id}`,
    plan_id: "tutor-affiliate",
    status: canceled_at ? "canceled" : "active",
    canceled_at,
    current_period_end: "2027-01-20T00:00:00Z",
    created_at: "2026-06-01T00:00:00Z",
    trial_end: null,
  });
  const all = await seatEnds(
    run({
      users: [
        ...["ann", "ben", "cal", "dee", "eve"].map((id) => person(id, id, "student")),
        person("theo", "Theo", "affiliate_tutor"),
        person("vera", "Vera", "affiliate_tutor"),
      ],
      schools: [
        { id: "on", name: "Lincoln High School" },
        { id: "over", name: "Old High School" },
      ],
      school_classes: [
        { id: "open", archived_at: null },
        { id: "shut", archived_at: at },
      ],
      school_seats: [
        seat("1", "ann", "on", "open"),
        seat("2", "ben", "on", "shut"),
        seat("3", "cal", "over", "open"),
      ],
      plan_grants: [
        seatOf("ann", "on", "2027-06-30T00:00:00Z"),
        seatOf("ben", "on", "2027-06-30T00:00:00Z"),
        seatOf("cal", "over", "2026-06-30T00:00:00Z"),
      ],
      tutor_affiliates: [
        { id: "g1", tutor_user_id: "theo" },
        { id: "g2", tutor_user_id: "vera" },
      ],
      tutor_affiliate_redemptions: [code("4", "dee", "g1"), code("5", "eve", "g2")],
      subscriptions: [plan("theo", null), plan("vera", "2026-10-01T00:00:00Z")],
    })
  );
  const due = (await Promise.all(all.map(async (d) => ({ ...d, mail: await d.write() })))).flatMap(
    ({ mail, ...d }) => (mail ? [{ ...d, mail }] : [])
  );
  // Cal's school had ended and Vera's plan had stopped: both were on Free already
  expect(due.map((d) => d.userId).sort()).toEqual(["ann", "ben", "dee"]);
  const said = (id: string) => drawMail(due.find((d) => d.userId === id)!.mail).text;
  expect(said("ann")).toContain(
    "If you believe this is a mistake, contact your school's IT department."
  );
  // the class closed: nobody took Ben off by mistake
  expect(said("ben")).not.toContain("mistake");
  expect(said("ben")).toContain("contact your school's IT department");
  expect(said("dee")).toContain("ask Theo for a new code and join again");
});

it("tells a tutor who left their class, and not of one who is still their student", async () => {
  m.tutor.set("kid", "elena");
  const left = (user_id: string) => ({ user_id, cohort_id: "c1", left_at: at });
  const due = await tutorLost(
    run({
      users: [
        person("kid", "Maya", "student"),
        person("leo", "Leo", "student"),
        person("elena", "Elena", "tutor"),
      ],
      tutor_assignments: [],
      cohorts: [{ id: "c1", name: "Sunday class", tutor_user_id: "elena", archived_at: null }],
      cohort_members: [left("kid"), left("leo")],
    })
  );
  expect(due.map((d) => [d.userId, d.mail.subject])).toEqual([
    ["elena", expect.stringContaining("Leo")],
  ]);
});

it("a student with no name yet goes by what the parent typed for the link, so two emails are told apart", async () => {
  const link = (student: string) => ({
    parent_user_id: "mom",
    student_user_id: student,
    created_at: at,
  });
  const invite = (student: string, student_label: string) => ({
    parent_user_id: "mom",
    accepted_by_user_id: student,
    student_label,
    created_at: at,
  });
  const db = memorySupabase({
    users: [
      person("mom", "Rachel", "parent"),
      person("a", "", "student"),
      person("b", "Maya", "student"),
    ],
    parent_student_links: [link("a"), link("b")],
    student_invites: [invite("a", "Leo"), invite("b", "Mimi")],
  });
  const due = await connected({
    db: db.client as never,
    now: new Date(at),
    since: "2026-12-30T06:00:00Z",
  });
  const words = due.map((d) => JSON.stringify(d.mail));
  expect(words[0]).toContain("Leo");
  expect(words[1]).toContain("Maya");
  expect(words[1]).not.toContain("Mimi");
  // every later email of theirs says the same name
  const mine = (await parentsOf(db.client as never, ["a", "b"])).get("a");
  expect(mine?.map((p) => nameOf(undefined, p.calls))).toEqual(["Leo"]);
});

it("nobody with a score is asked to find their starting score, whichever test gave it", async () => {
  const early = "2026-12-31T05:00:00Z";
  const made = ["new", "checked", "examined"].map((id) => ({
    ...person(id, "", "student"),
    created_at: early,
  }));
  const db = memorySupabase({
    users: made,
    subscriptions: [],
    plan_grants: [],
    diagnostic_results: [{ id: "d", user_id: "checked" }],
    exam_sittings: [
      {
        id: "e",
        student_id: "c_examined",
        completed_at: early,
        total: 400,
        result: { total: 400 },
      },
    ],
  });
  const due = await welcomeFree({
    db: db.client as never,
    now: new Date(at),
    since: "2026-12-30T06:00:00Z",
  });
  expect(due.map((d) => d.userId)).toEqual(["new"]);
});

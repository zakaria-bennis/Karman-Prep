// Who hears that a student said no to their request, and the founder's own words about a new tutor and a lost class.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { drawMail } from "../mail";
import { seatEnded, tutorGiven } from "../people-news";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => null }));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => null }));
vi.mock("@/lib/supabase/queries/chat", () => ({ stillTeaches: async () => false }));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: async () => ({ planId: "free" }) }));
import { declined } from "./people";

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
    ],
  });
  const due = await declined({
    db: db.client as never,
    now: new Date(at),
    since: "2026-12-30T06:00:00Z",
  });
  expect(due.map((d) => [d.to, d.mail.subject])).toEqual([
    ["mom@example.com", "Leo declined your request"],
    ["mom@example.com", "Your student declined your request"],
    ["mom@example.com", "Maya declined your request"],
  ]);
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
  expect(said).toMatch(/If this was a mistake, ask your teacher for the class code/);
});

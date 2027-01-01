// Send and set homework: the status goes and the homework is set, or neither, whatever refused it. Against an
// in-memory database, so the rows written are the rows checked. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  mail: vi.fn(),
  booking: {} as Record<string, unknown>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@karmanprep.com",
  resend: { emails: { send: h.mail } },
}));
const tutor = {
  ...{ clerkId: "c-t", userId: "u-t", role: "tutor", kind: "staff", first: "Dana" },
  ...{ name: "Dana Reyes", email: "dana@example.com", readOnly: false, zone: "America/Chicago" },
};
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: async () => tutor,
  tutorWriter: async () => tutor,
  mayTeach: async () => true,
  ownsBooking: async () => h.booking,
  clerkIdOf: async () => "c-ana",
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/tutor-pay/hold", () => ({ holdUnheld: async () => {} }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));
vi.mock("@/lib/tutor-portal/start", () => ({ startLink: vi.fn() }));

import { SKILLS72 } from "@/lib/skills/ids72";
import { actionSendStatus } from "./status-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const MIN = 60_000;
const at = (min: number) => new Date(Date.now() + min * MIN).toISOString();
const SKILLS = [SKILLS72[0].id, SKILLS72[1].id];
const DUE = at(3 * 1440).slice(0, 10);
const press = () =>
  actionSendStatus({
    ...{ bookingId: ID, subject: "Ana Status (1/5)", via: ["portal", "email"] },
    text: "Session Duration\n\n7-8 PM (1 hour)\n\nSession Summary\n\nAna worked on circles.",
    homework: { skillIds: SKILLS, dueOn: DUE },
  });
const homework = () => h.db.tables.tutor_homework;
const told = () => h.db.tables.parent_session_notes;
const open = (more: object = {}, opts: object = {}, start = -70) => {
  h.booking = { studentId: "u-ana", start: at(start), end: at(start + 60), minutes: 60 };
  h.booking.status = "scheduled";
  const db = memorySupabase(
    {
      users: [
        { id: "u-ana", clerk_id: "c-ana", first_name: "Ana" },
        { id: "u-t", clerk_id: "c-t", first_name: "Dana", hourly_rate: 50 },
        { id: "u-p", clerk_id: "c-p", first_name: "Pat", email: "pat@example.com" },
      ],
      bookings: [
        {
          ...{ id: ID, recap_email_sent: false, session_id: "s1", status: "scheduled" },
          ...{ tutor_id: "u-t", cohort_id: null, plan_tier: "private", ...more },
        },
      ],
      sessions: [
        { id: "s1", recap_email_sent: false, cohort_id: null, payout_status: "not_eligible" },
      ],
      parent_student_links: [
        {
          ...{ student_user_id: "u-ana", parent_user_id: "u-p" },
          parent: { id: "u-p", email: "pat@example.com", time_zone: null },
        },
      ],
      ...{ tutor_homework: [], parent_session_notes: [], tutor_notes: [], quiz_runs: [] },
      ...{ status_email_log: [], tutor_session_plans: [], session_attendance: [] },
      ...{ cohort_members: [], email_failures: [] },
    },
    opts
  );
  h.db = db;
};

beforeEach(() => {
  vi.clearAllMocks();
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  open();
});

it("goes with its homework", async () => {
  expect(await press()).toMatchObject({ ok: true, value: { homework: { value: 2 } } });
  expect(homework().map((r) => r.target_id)).toEqual(SKILLS);
  expect(told()).toHaveLength(1);
});

it("sets none for a session that has not begun, was canceled, or has its status already", async () => {
  open({}, {}, 7 * 1440);
  expect((await press()).ok).toBe(false);
  open({ status: "cancelled" });
  expect((await press()).ok).toBe(false);
  open({ recap_email_sent: true });
  expect((await press()).ok).toBe(false);
  expect(homework()).toEqual([]);
});

it("sets none when it was canceled at the very moment of sending", async () => {
  const row = h.db.tables.bookings[0];
  const from = h.db.client.from.bind(h.db.client);
  let reads = 0;
  // read as standing, then canceled before it is claimed
  h.db.client.from = ((table: string) => {
    if (table === "bookings" && reads++ === 1) row.status = "cancelled";
    return from(table);
  }) as never;
  expect(await press()).toMatchObject({ ok: false, error: expect.stringMatching(/canceled/) });
  expect(homework()).toEqual([]);
  expect(h.mail).not.toHaveBeenCalled();
});

it("takes it back when the parents' email did not go, and sets it once when the next press does", async () => {
  h.mail.mockResolvedValue({ data: null, error: { name: "", message: "down" } });
  expect((await press()).ok).toBe(false);
  expect(homework()).toEqual([]);
  expect(told()).toEqual([]);
  h.mail.mockResolvedValue({ data: { id: "m1" }, error: null });
  expect((await press()).ok).toBe(true);
  expect(homework()).toHaveLength(2);
});

it("leaves homework they had before when it takes its own back", async () => {
  const had = {
    ...{ id: "old", student_user_id: "u-ana", kind: "skill_practice", target_id: SKILLS[0] },
    ...{ exam_form: null, title: "x", due_on: DUE, status: "assigned", created_at: at(-999) },
  };
  homework().push(had);
  h.mail.mockResolvedValue({ data: null, error: { name: "", message: "down" } });
  await press();
  expect(homework().map((r) => r.id)).toEqual(["old"]);
});

it("sends nothing when the homework was not set", async () => {
  open({}, { refuses: (_: string, table: string) => table === "tutor_homework" });
  expect(await press()).toMatchObject({
    ok: false,
    error: expect.stringMatching(/Nothing was sent/),
  });
  expect(told()).toEqual([]);
  expect(h.mail).not.toHaveBeenCalled();
  expect(h.db.tables.bookings[0].recap_email_sent).toBe(false);
});

it("is sent and set once from two presses", async () => {
  const both = await Promise.all([press(), press()]);
  expect(both.filter((r) => r.ok)).toHaveLength(1);
  expect(homework()).toHaveLength(2);
  expect(told()).toHaveLength(1);
});

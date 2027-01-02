// A tutor whose student has moved on still writes the status of their own last session: from the session itself, with
// nothing of the student's record as it is now. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  teaches: false,
  write: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db.client }));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: true, FROM: "", resend: null }));
vi.mock("./access", () => ({ mayTeach: async () => h.teaches, tutorById: vi.fn() }));
vi.mock("./links", () => ({
  linkReady: () => true,
  zoomOpenTo: () => true,
  sendFromLinkedMail: vi.fn(),
}));
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./status-ai", () => ({ writeStatus: h.write }));
vi.mock("./ai", () => ({ askModel: async () => null, DRAFT_MS: 60_000 }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./student", () => ({
  loadStudentView: async () => ({
    first: "Ana",
    plan: [{ skill: "Percentages", why: "", covered: false }],
    homework: [
      { id: "h1", title: "Practice: Verb Forms", state: "late", dueOn: "2026-12-20", doneAt: null },
    ],
    exam: null,
    findings: null,
    last: null,
    testDate: "2027-03-13",
    next: { id: "b9", at: "2026-12-30T22:00:00.000Z" },
    student: { sittings: [], days: 0 },
  }),
}));

import type { TutorCaller } from "./access";
import { buildStatusDraft } from "./status-server";

const caller = { userId: "u-old", name: "Daniel Reed", zone: "America/Chicago" } as TutorCaller;
const draft = async (sent = false) => {
  h.db = memorySupabase({
    users: [
      { id: "u-ana", clerk_id: "c-ana", first_name: "Ana", time_zone: null },
      { id: "u-mom", email: "parent@example.com", time_zone: null },
    ],
    bookings: [{ id: "b1", recap_email_sent: sent, status_pending: null, status_pending_at: null }],
    session_transcripts: [
      {
        ...{ id: "t1", booking_id: "b1", source: "zoom", created_at: "2026-12-20T23:30:00Z" },
        body: "Daniel: Today is circle equations. Ana: The radius is four.",
      },
    ],
    parent_student_links: [{ student_user_id: "u-ana", parent_user_id: "u-mom" }],
    tutor_settings: [{ tutor_user_id: "u-old", mail_provider: "google" }],
    status_email_log: [],
  });
  const session = { start: "2026-12-20T22:00:00.000Z", end: "2026-12-20T23:00:00.000Z" };
  return (await buildStatusDraft(
    caller,
    "b1",
    { studentId: "u-ana", ...session, minutes: 60 },
    0
  ))!;
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T18:00:00Z") });
  h.write.mockReset().mockResolvedValue(null);
  h.teaches = false;
});

it("holds the session and its transcript, and nothing set, booked or saved since", async () => {
  const d = await draft();
  expect(d.subject).toBe("Ana Status (12/20)");
  expect(d.notes?.body).toContain("circle equations");
  expect(d.text).not.toMatch(/Verb Forms|Percentages|12\/30|December 30|March/);
  // they have no next session with the student to promise
  expect(d.text).not.toMatch(/next session/i);
  expect(d.text).toMatch(/Next Steps\n\nFor homework, Ana [^\n]+\n\nBest regards,\nDaniel Reed$/);
  expect(d).toMatchObject({ picks: [], others: [], open: 0, overdue: 0, to: [] });
  expect(JSON.stringify(h.write.mock.calls)).not.toMatch(/Verb Forms|Percentages|2026-12-30/);
});

it("still goes to the parents through Karman, and not from the tutor's own mailbox", async () => {
  expect((await draft()).can).toEqual({ chat: true, email: true, linked: null });
  expect((await draft(true)).missed).toEqual([]);
});

it("is written from the whole record by the tutor they have now", async () => {
  h.teaches = true;
  const d = await draft();
  expect(d.text).toMatch(/Verb Forms/);
  expect(d.text).toContain("In our next session, we will");
  expect(d).toMatchObject({ open: 1, to: ["parent@example.com"], can: { linked: "google" } });
});

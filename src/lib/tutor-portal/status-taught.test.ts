// What a Karman tutor's draft tells the parents was taught: only what the session's transcript says (founder,
// 2026-12-30), never a plan and never a tick. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown, view: vi.fn(), write: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: false, FROM: "", resend: null }));
vi.mock("./links", () => ({
  linkReady: () => false,
  zoomOpenTo: () => true,
  sendFromLinkedMail: vi.fn(),
}));
vi.mock("./access", () => ({ tutorById: vi.fn(), mayTeach: async () => true }));
vi.mock("./student", () => ({ loadStudentView: h.view }));
vi.mock("./zoom", () => ({ pullZoomTranscript: async () => false }));
vi.mock("./status-ai", () => ({ writeStatus: h.write }));
vi.mock("./ai", () => ({ askModel: async () => null, DRAFT_MS: 60_000 }));
vi.mock("@/lib/student-memory/store", () => ({ taughtIn: async () => [] }));
vi.mock("./status-facts", () => ({
  statusFacts: () => ({
    exam: null,
    done: [],
    open: [],
    week: null,
    improving: [],
    weak: [],
    habit: null,
    sat: null,
  }),
}));

import type { TutorCaller } from "./access";
import { buildStatusDraft } from "./status-server";

const caller = { userId: "u-tutor", name: "Daniel Reed", zone: "America/Chicago" } as TutorCaller;
const start = "2027-01-12T22:00:00.000Z";
const end = "2027-01-12T23:00:00.000Z";
const draft = async (covered: boolean, transcript?: string) => {
  h.client = memorySupabase({
    users: [{ id: "u-ana", clerk_id: "c-ana", first_name: "Ana", time_zone: null }],
    bookings: [
      { id: "b1", recap_email_sent: false, status_pending: null, status_pending_at: null },
    ],
    session_transcripts: transcript
      ? [{ id: "t1", booking_id: "b1", body: transcript, source: "zoom", created_at: end }]
      : [],
    parent_student_links: [],
    tutor_settings: [],
  }).client;
  h.view.mockResolvedValue({
    first: "Ana",
    plan: [
      { skill: "Percentages", why: "", covered },
      { skill: "Verb forms", why: "", covered: false },
    ],
    homework: [],
    exam: null,
    next: null,
    student: { sittings: [], days: 0 },
  });
  return buildStatusDraft(caller, "b1", { studentId: "u-ana", start, end, minutes: 60 }, 0);
};

describe("what the parents are told was taught", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(end) + 12 * 3_600_000 });
    h.write.mockResolvedValue(null);
  });

  it("names no skill without a transcript, marked covered or not, and says why there is none", async () => {
    const got = await draft(true);
    expect(got?.why).toBe("connect");
    // what was ticked still chooses the homework
    expect(got?.text).toContain("a practice set on Percentages");
    expect(got?.text).not.toMatch(/covered|worked|Verb Forms/);
    expect(h.write.mock.calls[0][0]).toMatchObject({ covered: [], planned: undefined });
  });

  it("names what the transcript says, over what was marked covered", async () => {
    const got = await draft(true, "Tutor: today is circle equations, start to finish.");
    expect(got?.text).toContain("we covered Circle Equations");
    expect(got?.text).not.toMatch(/Percentages|Verb Forms/);
    expect(got?.why).toBeNull();
  });

  it("gives the plan to the model to look for in a transcript, and keeps it out of the draft", async () => {
    const got = await draft(false, "Tutor: shall we begin?");
    expect(h.write.mock.calls[0][0]).toMatchObject({
      covered: [],
      planned: ["Percentages", "Verb forms"],
    });
    expect(got?.text).not.toMatch(/we covered/);
  });
});

// Whose status a session is, once its student has moved to another tutor. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  build: vi.fn(),
  send: vi.fn(),
  mail: vi.fn(),
  role: "tutor",
  mine: [] as string[],
  days: 120,
}));
vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ actionAssign: vi.fn() }));
vi.mock("@/lib/attendance/read", () => ({ outcomesOf: async () => new Map() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c-old" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (c: string) => ({ clerkId: c, isImpersonating: false }),
}));
// the student has moved to another tutor: this one's scope is empty
vi.mock("@/lib/supabase/queries/tutor", () => ({
  fetchTutorScope: async () => ({ cohorts: [], studentClerkIds: m.mine, tutorUserId: "t-old" }),
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({
  resolveAffiliateManagement: async () => ({
    allowed: m.role === "affiliate_tutor",
    capabilities: new Set(["assign"]),
  }),
}));
vi.mock("@/lib/tutor-portal/status-server", () => ({
  buildStatusDraft: m.build,
  sendStatus: m.send,
  keepEdits: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/zoom", () => ({ pullZoomTranscript: vi.fn(), zoomMeeting: vi.fn() }));
vi.mock("@/lib/tutor-portal/own-status", () => ({ writeOwnStatus: vi.fn() }));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({ markOwnStatusSent: vi.fn() }));
vi.mock("@/lib/question-ask/limit", () => ({
  takeAsk: async () => ({ ok: true, left: 1, giveBack: async () => {} }),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send: m.mail } },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (t: string) => {
      let columns = "";
      const old = new Date(Date.now() - m.days * 86_400_000).toISOString();
      const read = () =>
        t === "users" && columns === "clerk_id"
          ? { clerk_id: "c-kid" }
          : t === "users"
            ? {
                id: "t-old",
                role: m.role,
                first_name: "Karman Billing",
                last_name: null,
                email: "x@example.com",
                time_zone: null,
              }
            : t === "bookings"
              ? {
                  tutor_id: "t-old",
                  student_id: "s1",
                  scheduled_start: old,
                  scheduled_end: old,
                  duration_minutes: 60,
                  status: "completed",
                }
              : null;
      const q: Record<string, unknown> = {};
      q.select = (c: string) => ((columns = c), q);
      for (const k of ["eq", "is", "order", "limit", "update", "delete"]) q[k] = () => q;
      q.maybeSingle = async () => ({ data: read(), error: null });
      q.insert = async () => ({ error: null });
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: read(), error: null }).then(ok);
      return q;
    },
  }),
}));
import { actionSendStatus } from "@/app/tutor/_portal/status-actions";
import { draftFor } from "@/lib/tutor-portal/status-asks";
const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.role = "tutor";
  m.mine = [];
  m.days = 120;
  m.build.mockResolvedValue({ to: ["parent@example.com"], text: "today's scores" });
  m.send.mockResolvedValue({ ok: true, sent: ["portal"] });
  m.mail.mockResolvedValue({ data: { id: "1" } });
});
describe("statuses", () => {
  it("a tutor the student left months ago gets no fresh draft of their record", async () => {
    const r = await draftFor({ bookingId: ID, fresh: true });
    expect(r.ok).toBe(false);
  });
  it("nor writes to the parents", async () => {
    const r = await actionSendStatus({
      bookingId: ID,
      subject: "Hello there",
      text: "x".repeat(60),
      via: ["portal", "chat"],
    });
    expect(r.ok).toBe(false);
  });
  it("the last status is still theirs to write, just after a handover", async () => {
    m.days = 3;
    expect((await draftFor({ bookingId: ID })).ok).toBe(true);
  });
  it("it goes through Karman then, and no parent's address comes back", async () => {
    m.days = 3;
    m.send.mockResolvedValue({ ok: true, sent: ["portal"], missed: ["parent@example.com"] });
    const words = { bookingId: ID, subject: "Hello there", text: "x".repeat(60) };
    const r = await actionSendStatus({ ...words, via: ["portal", "linked"] });
    expect(r).toEqual({ ok: true, value: { sent: ["portal"], missed: [], homework: null } });
    expect(m.send.mock.calls[0][4]).toEqual(["portal", "email"]);
    m.mine = ["c-kid"];
    const still = await actionSendStatus({ ...words, via: ["portal", "linked"] });
    expect(still).toMatchObject({ value: { missed: ["parent@example.com"] } });
    expect(m.send.mock.calls[1][4]).toEqual(["portal", "linked"]);
  });
  it("a tutor who still teaches the student writes one however late", async () => {
    m.mine = ["c-kid"];
    expect((await draftFor({ bookingId: ID })).ok).toBe(true);
  });
});

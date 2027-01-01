import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  send: vi.fn(),
  again: vi.fn(async () => true),
  success: vi.fn(),
  retry: vi.fn(),
  booking: vi.fn(),
  kind: "booking_confirmation",
  /** The session as it is now. */
  now: { status: "scheduled", scheduled_start: "2099-11-01T10:00:00+00:00" },
}));
// the session is still to come: one that has begun is not written about any more
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "fixture@example.invalid",
  resend: { emails: { send: m.send } },
}));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  listPendingFailedEmails: async () => [
    {
      id: "fixture-email",
      kind: m.kind,
      attempts: 1,
      booking_id: "fixture-booking",
      payload: {
        uid: "fixture",
        studentEmail: "fixture@example.invalid",
        studentFirstName: "Fixture",
        studentFullName: "Synthetic Fixture",
        parentEmails: [],
        tutorName: "Synthetic Tutor",
        timeZone: "UTC",
      },
    },
  ],
  markFailedEmailSucceeded: m.success,
  recordFailedEmailRetryOutcome: m.retry,
  deserializeEmailArgs: (args: Record<string, unknown>) => ({
    ...args,
    start: new Date("2099-11-01T10:00:00Z"),
    end: new Date("2099-11-01T11:00:00Z"),
    oldStart: new Date("2099-10-30T10:00:00Z"),
  }),
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  updateBooking: m.booking,
  findBookingById: async () => m.now,
}));
vi.mock("@/lib/parent/daily-email-cron", () => ({ runDailyParentEmailsNow: async () => null }));
vi.mock("@/lib/student-email/cron", () => ({ runStudentEmailsNow: async () => null }));
vi.mock("@/lib/parent/alerts-cron", () => ({ runParentAlertsNow: async () => null }));
vi.mock("@/lib/message-assistant/sweep-cron", () => ({ runAssistantSweepNow: async () => null }));
vi.mock("@/lib/mail/again", () => ({ sendAgain: m.again }));
vi.mock("@/lib/mail/runs/run", () => ({ runMails: async () => ({ sent: 0, failed: 0 }) }));
vi.mock("@/lib/tutor-calendar/sync", () => ({ runDueCalendars: async () => undefined }));
vi.mock("@/lib/integrity/job", () => ({ runIntegrityJobNow: async () => null }));
vi.mock("@/lib/observability/cron", () => ({
  withCronInstrumentation: (_: string, handler: unknown) => handler,
}));
import { POST } from "./route";
const request = () =>
  new Request("https://example.invalid/api/cron/retry-failed-emails", {
    method: "POST",
    headers: { authorization: "Bearer synthetic-secret" },
  });
beforeEach(() => {
  vi.clearAllMocks();
  m.kind = "booking_confirmation";
  m.now = { status: "scheduled", scheduled_start: "2099-11-01T10:00:00+00:00" };
  vi.stubEnv("CRON_SECRET", "synthetic-secret");
  vi.stubEnv("RESEND_API_KEY", "made-up");
  m.success.mockResolvedValue(undefined);
  m.retry.mockResolvedValue(undefined);
  m.booking.mockResolvedValue(undefined);
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it("keeps resolved provider errors pending and never sets successful booking/queue flags", async () => {
  m.send.mockResolvedValue({ data: null, error: { name: "validation_error" } });
  const res = await POST(request());
  expect(await res.json()).toEqual({ processed: 1, succeeded: 0, failed: 1, gaveUp: 0 });
  expect(m.success).not.toHaveBeenCalled();
  expect(m.booking).not.toHaveBeenCalled();
  expect(m.retry).toHaveBeenCalledWith(
    expect.objectContaining({ id: "fixture-email", priorAttempts: 1 })
  );
});
it("marks a provider-accepted email successful", async () => {
  m.send.mockResolvedValue({ data: { id: "accepted-fixture" }, error: null });
  expect(await (await POST(request())).json()).toMatchObject({ succeeded: 1, failed: 0 });
  expect(m.booking).toHaveBeenCalledWith("fixture-booking", { confirmation_email_sent: true });
  expect(m.success).toHaveBeenCalledWith("fixture-email");
});
it.each(["booking_confirmation", "booking_reschedule"])(
  "a waiting %s is dropped once its session was canceled or moved",
  async (kind) => {
    m.kind = kind;
    const scheduled_start = m.now.scheduled_start;
    for (const now of [
      { status: "cancelled", scheduled_start },
      { status: "scheduled", scheduled_start: "2099-11-02T10:00:00+00:00" },
    ]) {
      m.now = now;
      await POST(request());
    }
    expect(m.send).not.toHaveBeenCalled();
    expect(m.booking).not.toHaveBeenCalled();
    expect(m.success).toHaveBeenCalledTimes(2);
  }
);
it("one about a session that has begun is dropped", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2099-11-01T10:05:00Z") });
  try {
    await POST(request());
  } finally {
    vi.useRealTimers();
  }
  expect(m.send).not.toHaveBeenCalled();
  expect(m.success).toHaveBeenCalledWith("fixture-email");
});
it("a waiting reschedule still true is sent", async () => {
  m.kind = "booking_reschedule";
  m.send.mockResolvedValue({ data: { id: "accepted-fixture" }, error: null });
  await POST(request());
  expect(m.send).toHaveBeenCalled();
});
it("does not report success when the queue success update rejects", async () => {
  m.send.mockResolvedValue({ data: { id: "accepted-fixture" }, error: null });
  m.success.mockRejectedValue(new Error("Synthetic database failure"));
  expect(await (await POST(request())).json()).toMatchObject({ succeeded: 0, failed: 1 });
  expect(m.retry).toHaveBeenCalledOnce();
});

it("sends an email that waited here again, and keeps it when it is refused again", async () => {
  m.kind = "mail";
  await POST(request());
  expect(m.again).toHaveBeenCalledOnce();
  expect(m.success).toHaveBeenCalledWith("fixture-email");
  m.success.mockClear();
  m.again.mockRejectedValueOnce(new Error("Synthetic"));
  await POST(request());
  expect(m.success).not.toHaveBeenCalled();
  expect(m.retry).toHaveBeenCalledOnce();
});

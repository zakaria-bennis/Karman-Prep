// The 2-minute cron with the dishonesty job switched on in its hours and a database read that never
// answers (review, 2026-12-17): the failed emails are retried first, and the request still ends,
// at the job's own limit. Invented rows only; no network.
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ order: [] as string[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrity/switch", () => ({ DISHONESTY_CHECK_ON: true }));
vi.mock("@/lib/supabase/server", () => {
  // every read waits forever
  const hang: unknown = new Proxy(
    {},
    {
      get: (_, key) => (key === "then" ? () => m.order.push("job read waits") : () => hang),
    }
  );
  return { createAdminClient: () => ({ from: () => hang }) };
});
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  listPendingFailedEmails: async () => [
    {
      id: "fixture-email",
      kind: "booking_confirmation",
      attempts: 1,
      booking_id: null,
      payload: { start: new Date("2026-12-18T20:00:00Z") },
    },
  ],
  deserializeEmailArgs: (args: unknown) => args,
  markFailedEmailSucceeded: async () => void m.order.push("email sent"),
  recordFailedEmailRetryOutcome: async () => undefined,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: async () => undefined,
  sendBookingCancellation: async () => undefined,
  sendBookingReschedule: async () => undefined,
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({ updateBooking: async () => undefined }));
vi.mock("@/lib/parent/daily-email-cron", () => ({ runDailyParentEmailsNow: async () => null }));
vi.mock("@/lib/student-email/cron", () => ({ runStudentEmailsNow: async () => null }));
vi.mock("@/lib/parent/alerts-cron", () => ({ runParentAlertsNow: async () => null }));
vi.mock("@/lib/message-assistant/sweep-cron", () => ({ runAssistantSweepNow: async () => null }));
vi.mock("@/lib/observability/cron", () => ({
  withCronInstrumentation: (_: string, handler: unknown) => handler,
}));

import { POST } from "./route";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("retries the emails first, and a job read that never answers stops at the job's limit", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T07:30:00Z"));
  vi.stubEnv("CRON_SECRET", "synthetic-secret");
  let done = false;
  const res = POST(
    new Request("https://example.invalid/api/cron/retry-failed-emails", {
      method: "POST",
      headers: { authorization: "Bearer synthetic-secret" },
    })
  ).then((r: Response) => {
    done = true;
    return r;
  });
  await vi.advanceTimersByTimeAsync(19_000);
  expect(m.order[0]).toBe("email sent");
  expect(m.order.slice(1)).toContain("job read waits");
  expect(done).toBe(false);
  await vi.advanceTimersByTimeAsync(1_500);
  expect(done).toBe(true);
  expect(await (await res).json()).toEqual({ processed: 1, succeeded: 1, failed: 0, gaveUp: 0 });
});

// A cancel on the site, and Cal's message about it arriving before our own request has written the
// booking (reliability B7): the hour is never recorded as lost, and the email says so. The real cancel
// route and the real webhook, on an in-memory database. Synthetic people only.
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** What Cal does when it is asked to cancel. */
  cal: vi.fn(),
  emails: [] as { withinWindow: boolean; creditForfeited: boolean }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "clerk_tutor" }) }));
vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: unknown) => handler,
}));
vi.mock("@/lib/integrations/cal", async () => ({
  ...(await vi.importActual<object>("@/lib/integrations/cal/types")),
  cancelBooking: t.cal,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: vi.fn(),
  sendBookingReschedule: vi.fn(),
  sendBookingCancellation: async (args: (typeof t.emails)[number]) => void t.emails.push(args),
}));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  enqueueFailedEmail: vi.fn(),
  serializeEmailArgs: (a: unknown) => a,
}));

import { POST as cancel } from "@/app/api/bookings/cancel/route";
import { POST as webhook } from "./route";

const BOOKING = "00000000-0000-4000-8000-0000000000b1";
const STUDENT = "00000000-0000-4000-8000-0000000000a1";
const TUTOR = "00000000-0000-4000-8000-0000000000a2";
const SECRET = "invented-secret";

/** Cal's message that the booking was cancelled, signed as Cal signs it. */
async function calSaysCancelled() {
  const body = JSON.stringify({ triggerEvent: "BOOKING_CANCELLED", payload: { uid: "cal-uid" } });
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("hex");
  const res = await (webhook as (r: Request) => Promise<Response>)(
    new Request("http://localhost/api/webhooks/cal", {
      method: "POST",
      headers: { "x-cal-signature-256": sig },
      body,
    })
  );
  expect(res.status).toBe(200);
}
const pressCancel = () =>
  cancel(
    new Request("http://localhost/api/bookings/cancel", {
      method: "POST",
      body: JSON.stringify({ bookingId: BOOKING }),
    }) as never
  );
const row = (table: string) => t.tables[table][0];

beforeEach(() => {
  vi.stubEnv("CAL_WEBHOOK_SECRET", SECRET);
  t.emails = [];
  t.cal.mockReset();
  t.tables = memorySupabase({
    users: [
      { id: STUDENT, clerk_id: "clerk_student", email: "s@example.com", first_name: "Sam" },
      { id: TUTOR, clerk_id: "clerk_tutor", email: "t@example.com", first_name: "Tam" },
    ],
    bookings: [
      {
        id: BOOKING,
        student_id: STUDENT,
        tutor_id: TUTOR,
        plan_tier: "private",
        cal_booking_uid: "cal-uid",
        status: "scheduled",
        // three hours away: inside the 24 hours
        scheduled_start: new Date(Date.now() + 3 * 3_600_000).toISOString(),
        scheduled_end: new Date(Date.now() + 4 * 3_600_000).toISOString(),
        cancelled_within_window: null,
        credit_forfeited: false,
        cancellation_email_sent: false,
      },
    ],
    tokens: [{ id: "token", assigned_booking_id: BOOKING, consumed_at: null }],
    booking_cancellation_intents: [],
    booking_changes: [],
    parent_student_links: [],
  }).tables;
});

describe("a tutor cancels three hours before", () => {
  it("Cal's message arriving first costs the student nothing", async () => {
    t.cal.mockImplementation(calSaysCancelled);
    expect((await pressCancel()).status).toBe(200);
    expect(row("bookings")).toMatchObject({
      status: "cancelled",
      cancelled_within_window: true,
      credit_forfeited: false,
    });
    expect(row("tokens")).toMatchObject({ assigned_booking_id: null, consumed_at: null });
    expect(t.emails).toEqual([
      expect.objectContaining({ withinWindow: true, creditForfeited: false }),
    ]);
  });

  it("the decision cannot be kept: Cal is not asked, and the session stays booked", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    Object.defineProperty(t.tables, "booking_cancellation_intents", {
      get: () => {
        throw new Error("down");
      },
    });
    expect((await pressCancel()).status).toBe(500);
    expect(t.cal).not.toHaveBeenCalled();
    expect(row("bookings").status).toBe("scheduled");
    quiet.mockRestore();
  });
});

describe("a session cancelled on Cal's own page", () => {
  it("still follows the 24-hour rule, and an old decision does not speak for it", async () => {
    // the site was asked to cancel an hour ago and Cal refused: that decision is over
    t.tables.booking_cancellation_intents = [
      {
        booking_id: BOOKING,
        scheduled_start: row("bookings").scheduled_start,
        within_window: true,
        credit_forfeited: false,
        created_at: new Date(Date.now() - 3_600_000).toISOString(),
      },
    ];
    await calSaysCancelled();
    expect(row("bookings")).toMatchObject({ status: "cancelled", credit_forfeited: true });
    expect(row("tokens").consumed_reason).toBe("forfeited_within_window");
  });
});

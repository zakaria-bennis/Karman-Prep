// A late cancel or move made on Cal's own page, while the database fails for a moment: Cal sends its message again, and
// the founder is told of it once. The real alerts, on an in-memory database. Made-up people.
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  /** Asked before each read and each write. */
  fails: (_table: string, _what: string): boolean => false,
  mail: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () =>
      mem(h.tables, {
        fails: (table, columns) => h.fails(table, columns),
        refuses: (action, table) => h.fails(table, action),
      }).client,
  };
});
vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: unknown) => handler,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: vi.fn(),
  sendBookingReschedule: vi.fn(),
  sendBookingCancellation: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  enqueueFailedEmail: vi.fn(),
  serializeEmailArgs: (a: unknown) => a,
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "hello@example.com",
  resend: { emails: { send: h.mail } },
}));
vi.mock("@/lib/mail/capture", () => ({ captured: async () => false }));

import { POST } from "./route";

const BOOKING = "00000000-0000-4000-8000-0000000000b1";
const SECRET = "invented-secret";
const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const says = async (triggerEvent: string, payload: object) => {
  const body = JSON.stringify({ triggerEvent, payload });
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("hex");
  const res = await (POST as (r: Request) => Promise<Response>)(
    new Request("http://localhost/api/webhooks/cal", {
      ...{ method: "POST", headers: { "x-cal-signature-256": sig }, body },
    })
  );
  return res.status;
};
const to = { startTime: at(72), endTime: at(73) };
const cancel = () => says("BOOKING_CANCELLED", { uid: "u", cancelledBy: "t@example.com" });
const move = () => says("BOOKING_RESCHEDULED", { uid: "u2", rescheduleUid: "u", ...to });
const told = () => h.mail.mock.calls.map(([m]) => (m as { subject: string }).subject.split(":")[0]);

beforeEach(() => {
  vi.stubEnv("CAL_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
  vi.stubEnv("RESEND_API_KEY", "re_none");
  h.mail.mockReset().mockResolvedValue({ data: { id: "m" }, error: null });
  h.fails = () => false;
  h.tables = memorySupabase({
    users: [
      { id: "s", clerk_id: "cs", role: "student", email: "s@example.com", first_name: "Sam" },
      { id: "t", clerk_id: "ct", role: "tutor", email: "t@example.com", first_name: "Tam" },
    ],
    bookings: [
      {
        ...{ id: BOOKING, student_id: "s", tutor_id: "t", cohort_id: null, session_id: "s1" },
        ...{ plan_tier: "private", cal_booking_uid: "u", status: "scheduled" },
        ...{ scheduled_start: at(3), scheduled_end: at(4), recap_email_sent: false },
        ...{ credit_forfeited: false, cancellation_email_sent: false },
      },
    ],
    sessions: [
      {
        ...{ id: "s1", tutor_id: "t", cohort_id: null, payout_status: "not_eligible" },
        ...{ payout_amount: null, pay_held_at: null, pay_held_for: null },
      },
    ],
    ...Object.fromEntries(
      ["webhook_events", "parent_student_links", "tokens", "booking_cancellation_intents"]
        .concat(["booking_changes"])
        .map((x) => [x, []])
    ),
  }).tables;
});
const paid = () => {
  Object.assign(h.tables.bookings[0], { recap_email_sent: true });
  Object.assign(h.tables.sessions[0], { payout_status: "pending", payout_amount: 40 });
};

describe.each([
  ["cancel", cancel, "Late cancel on Cal.com", "Canceled after its status"],
  ["move", move, "Late move on Cal.com", "Moved after its status"],
])("a late %s", (_, doIt, late, held) => {
  it.each(["sessions", "webhook_events", "tokens", "bookings"])(
    "is told once when %s fails once",
    async (table) => {
      let once = true;
      // bookings: only the write, which a read before it got past
      h.fails = (t, what) => {
        const now = once && t === table && (table !== "bookings" || what === "update");
        if (now) once = false;
        return now;
      };
      await doIt();
      expect(await doIt()).toBe(200);
      await doIt();
      expect(told()).toEqual([late]);
    }
  );

  it("is told once, with its pay, when the pay could not be held at first", async () => {
    paid();
    let once = true;
    h.fails = (t, what) => {
      const now = once && t === "sessions" && what === "update";
      if (now) once = false;
      return now;
    };
    expect(await doIt()).toBe(500);
    expect(await doIt()).toBe(200);
    await doIt();
    expect(told()).toEqual([held]);
    expect(h.tables.sessions[0].pay_held_at).toBeTruthy();
  });

  it("whose pay came while it was saved is told of too, and its pay waits", async () => {
    // the status goes out between the first look and the save
    h.fails = (t, what) => {
      if (t === "bookings" && what === "update") paid();
      return false;
    };
    expect(await doIt()).toBe(200);
    await doIt();
    expect(told()).toEqual([late, held]);
  });

  it("is saved when only the email fails: the alert is kept for the hourly job", async () => {
    h.mail.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await doIt()).toBe(200);
    expect(h.tables.webhook_events[0]).toMatchObject({ processed: false });
  });
});

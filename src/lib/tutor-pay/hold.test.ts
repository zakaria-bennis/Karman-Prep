// A Private session's pay when the session did not stand: canceled on Cal after its status went out, moved after it,
// or canceled while it was going out. The real send, Cal's real webhook and the hourly look, on made-up people.
import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  alert: vi.fn(),
  /** Something that happens while the status is going out to the parent. */
  meanwhile: null as null | (() => Promise<void>),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(h.tables).client };
});
vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: unknown) => handler,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: vi.fn(),
  sendBookingReschedule: vi.fn(),
  sendBookingCancellation: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: {
    emails: {
      send: async () => {
        await h.meanwhile?.();
        return { data: { id: "m" }, error: null };
      },
    },
  },
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/billing/alerts", () => ({ claimOnce: async () => true, alertOnce: h.alert }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  enqueueFailedEmail: vi.fn(),
  serializeEmailArgs: (a: unknown) => a,
}));
vi.mock("@/lib/integrations/cal", () => ({
  CalAdapterError: class extends Error {},
  cancelBooking: async () => ({}),
}));

import { POST as webhook } from "@/app/api/webhooks/cal/route";
import { decideSessions, settleSession } from "@/lib/attendance/decide";
import { carryOutCancel } from "@/lib/bookings/cancel";
import { sendStatus } from "@/lib/tutor-portal/status-server";
import { payStateOf } from "./rules";

const BOOKING = "00000000-0000-4000-8000-0000000000b1";
const STUDENT = "00000000-0000-4000-8000-0000000000a1";
const TUTOR = "00000000-0000-4000-8000-0000000000a2";
const PARENT = "00000000-0000-4000-8000-0000000000a3";
const SECRET = "invented-secret";
const MIN = 60_000;
const at = (m: number) => new Date(Date.now() + m * MIN).toISOString();

const calSays = async (triggerEvent: string, payload: object) => {
  const body = JSON.stringify({ triggerEvent, payload });
  const res = await (webhook as (r: Request) => Promise<Response>)(
    new Request("http://localhost/api/webhooks/cal", {
      method: "POST",
      headers: {
        "x-cal-signature-256": crypto.createHmac("sha256", SECRET).update(body).digest("hex"),
      },
      body,
    })
  );
  expect(res.status).toBe(200);
};
const cancelOnCal = (by = "t@example.com") =>
  calSays("BOOKING_CANCELLED", { uid: "u", cancelledBy: by });

const send = () => {
  const b = h.tables.bookings[0];
  return sendStatus(
    {
      ...{ clerkId: "ct", userId: TUTOR, role: "tutor", kind: "staff", first: "Tam", name: "Tam" },
      ...{ email: "t@example.com", readOnly: false, zone: "America/Chicago" },
    },
    BOOKING,
    {
      ...{ studentId: STUDENT, minutes: 60 },
      ...{ start: b.scheduled_start as string, end: b.scheduled_end as string },
    },
    { subject: "Sam Status", text: "x".repeat(60) },
    ["portal", "email"]
  );
};
const pay = () => {
  const s = h.tables.sessions[0];
  return [payStateOf(s as never, false), s.pay_held_for ?? null];
};
const told = () =>
  h.alert.mock.calls.map(([, kind, text]) => [kind, (text as { lines: string[] }).lines.at(-1)]);

beforeEach(() => {
  vi.stubEnv("CAL_WEBHOOK_SECRET", SECRET);
  h.alert.mockReset();
  h.meanwhile = null;
  h.tables = memorySupabase({
    users: [
      { id: STUDENT, clerk_id: "cs", role: "student", email: "s@example.com", first_name: "Sam" },
      {
        ...{ id: TUTOR, clerk_id: "ct", role: "tutor", email: "t@example.com" },
        ...{ first_name: "Tam", hourly_rate: 40 },
      },
      { id: PARENT, clerk_id: "cp", role: "parent", email: "p@example.com", first_name: "Pat" },
    ],
    bookings: [
      {
        ...{ id: BOOKING, student_id: STUDENT, tutor_id: TUTOR, cohort_id: null },
        ...{ session_id: "s1", plan_tier: "private", cal_booking_uid: "u", status: "scheduled" },
        // it began two minutes ago
        ...{ scheduled_start: at(-2), scheduled_end: at(58), duration_minutes: 60 },
        ...{ recap_email_sent: false, credit_forfeited: false, cancellation_email_sent: false },
      },
    ],
    sessions: [
      {
        ...{ id: "s1", tutor_id: TUTOR, cohort_id: null, status: "completed" },
        ...{ payout_status: "not_eligible", payout_amount: null, recap_email_sent: false },
        ...{ pay_held_at: null, pay_held_for: null, pay_approved_at: null },
      },
    ],
    parent_student_links: [
      {
        ...{ parent_user_id: PARENT, student_user_id: STUDENT, active: true },
      },
    ],
    ...Object.fromEntries(
      [
        ...["tokens", "booking_cancellation_intents", "booking_changes", "session_attendance"],
        ...["session_visits", "status_email_log", "parent_session_notes", "tutor_notes"],
        ...["tutor_session_plans", "tutor_settings", "tutor_parent_messages"],
      ].map((x) => [x, []])
    ),
  }).tables;
});

describe("a session canceled on Cal after its status went out", () => {
  it.each([
    ["the tutor", "t@example.com"],
    ["the student", "s@example.com"],
    ["nobody Cal names", ""],
  ])("by %s: its pay waits, and the founder is told", async (_, by) => {
    expect((await send()).ok).toBe(true);
    expect(pay()).toEqual(["held", "attendance"]);
    await cancelOnCal(by);
    expect(pay()).toEqual(["held", "canceled"]);
    expect(told()).toEqual([
      ["pay-held", expect.stringMatching(/already sent a status.*\$40\.00 is on hold/)],
    ]);
    await decideSessions(Date.now() + 240 * MIN);
    expect(pay()).toEqual(["held", "canceled"]);
  });

  it("pay that has left is not touched: he is told it has gone", async () => {
    await send();
    for (const state of ["approved", "paid"]) {
      const s = h.tables.sessions[0];
      s.payout_status = state;
      const before = JSON.stringify(s);
      h.alert.mockReset();
      await cancelOnCal();
      expect(JSON.stringify(h.tables.sessions[0])).toBe(before);
      expect(told()).toEqual([["pay-held", expect.stringMatching(/has already gone out/)]]);
    }
  });

  it("the pay of a missed session waits too", async () => {
    Object.assign(h.tables.bookings[0], { status: "no_show" });
    Object.assign(h.tables.sessions[0], {
      ...{ status: "no_show", payout_status: "pending", payout_amount: 40 },
    });
    await cancelOnCal();
    expect(pay()).toEqual(["held", "canceled"]);
    expect(told()).toEqual([["pay-held", expect.stringMatching(/already had pay/)]]);
  });

  it("with no status and no pay, only the late cancel is told, as before", async () => {
    await cancelOnCal();
    expect(pay()).toEqual(["none", null]);
    expect(h.alert).toHaveBeenCalledExactlyOnceWith(
      `cal-late-cancel:${BOOKING}`,
      "late-cancel",
      expect.anything()
    );
  });

  it("replaces the hold of a session Zoom did not show, so deciding it cannot release it", async () => {
    await send();
    await decideSessions(Date.now() + 240 * MIN);
    expect(pay()).toEqual(["held", "attendance"]);
    await cancelOnCal();
    expect(pay()).toEqual(["held", "canceled"]);
    expect(await settleSession(BOOKING, "held")).toBe(false);
    expect(pay()).toEqual(["held", "canceled"]);
  });
});

describe("canceled before or while its status goes out", () => {
  it("canceled first: no status, and no pay", async () => {
    await cancelOnCal();
    expect((await send()).ok).toBe(false);
    expect(pay()).toEqual(["none", null]);
  });

  it("canceled between the look and the send: no status, and no pay", async () => {
    // the send reads the booking as it was, and it is canceled before the send is claimed
    const real = h.tables.session_attendance;
    Object.defineProperty(h.tables, "session_attendance", {
      get: () => (Object.assign(h.tables.bookings[0], { status: "cancelled" }), real),
    });
    expect((await send()).ok).toBe(false);
    expect(pay()).toEqual(["none", null]);
    expect(h.tables.parent_session_notes).toEqual([]);
  });

  it("canceled while it goes out: the pay it makes waits, and he is told", async () => {
    h.meanwhile = () => cancelOnCal();
    expect((await send()).ok).toBe(true);
    expect(pay()).toEqual(["held", "canceled"]);
    expect(told()).toEqual([["pay-held", expect.stringMatching(/already sent a status/)]]);
  });

  it("canceled on the site, and the status goes out before the booking is marked: the same", async () => {
    await send();
    await carryOutCancel(memorySupabase(h.tables).client as never, {
      booking: h.tables.bookings[0] as never,
      ...{ by: TUTOR, byTutor: true, late: true, usesPass: false },
    });
    expect(pay()).toEqual(["held", "canceled"]);
    expect(told()).toEqual([["pay-held", expect.stringMatching(/is on hold/)]]);
  });
});

it("a status sent before Zoom's record is in: its pay waits, and goes on by itself once it was held", async () => {
  const visit = (who: string, what: string, m: number) => ({
    ...{ booking_id: BOOKING, who, what, at: at(m) },
  });
  h.tables.session_visits.push(visit("tutor", "in", -2), visit("student", "in", -1));
  await send();
  expect(pay()).toEqual(["held", "attendance"]);
  await decideSessions(Date.now() + 80 * MIN);
  expect(h.tables.session_attendance).toMatchObject([{ outcome: "held" }]);
  expect(pay()).toEqual(["approved", null]);
});

it("nothing will decide a session of long ago, so its pay doesn't wait for that", async () => {
  const week = -8 * 24 * 60;
  Object.assign(h.tables.bookings[0], { scheduled_start: at(week), scheduled_end: at(week + 60) });
  await send();
  expect(pay()).toEqual(["approved", null]);
});

it("a status sent once Zoom left the session unclear: its pay waits, and once held it does not", async () => {
  const b = h.tables.bookings[0];
  for (const outcome of ["unclear", "held"]) {
    h.tables.session_attendance = [{ booking_id: BOOKING, outcome }];
    Object.assign(b, { recap_email_sent: false });
    Object.assign(h.tables.sessions[0], {
      ...{ recap_email_sent: false, payout_status: "not_eligible", pay_held_at: null },
    });
    await send();
    expect(pay()[0]).toBe(outcome === "unclear" ? "held" : "approved");
  }
});

describe("moved on Cal to a later time, after its status went out", () => {
  const moveOnCal = (m: number) =>
    calSays("BOOKING_RESCHEDULED", {
      ...{ uid: "u2", rescheduleUid: "u", startTime: at(m), endTime: at(m + 60) },
    });

  it("its pay waits, and he is told", async () => {
    await send();
    await moveOnCal(3 * 24 * 60);
    expect(pay()).toEqual(["held", "moved"]);
    expect(told()).toEqual([["pay-held", expect.stringMatching(/is on hold/)]]);
  });

  it("the pay is let go once the moved session was held", async () => {
    await send();
    await moveOnCal(60);
    const b = h.tables.bookings[0];
    for (const who of ["tutor", "student"])
      h.tables.session_visits.push({
        ...{ booking_id: BOOKING, who, what: "in", at: b.scheduled_start },
      });
    await decideSessions(Date.now() + 240 * MIN);
    expect(h.tables.session_attendance[0]).toMatchObject({ outcome: "held" });
    expect(pay()).toEqual(["approved", null]);
  });
});

describe("Cal sends the same message again after the founder released and approved the pay", () => {
  const DAY = 24 * 60;
  const moveOnCal = (uid: string, was: string, start: string) =>
    calSays("BOOKING_RESCHEDULED", {
      ...{ uid, rescheduleUid: was, startTime: start },
      endTime: new Date(Date.parse(start) + 60 * MIN).toISOString(),
    });
  const letGo = () =>
    Object.assign(h.tables.sessions[0], {
      ...{ pay_held_at: null, pay_held_for: null, pay_approved_at: at(0) },
    });
  const stands = () => {
    expect(pay()).toEqual(["approved", null]);
    expect(h.tables.sessions[0].pay_approved_at).toBeTruthy();
  };

  beforeEach(() => {
    h.tables.webhook_events = [];
    h.alert.mockImplementation(async (key: string) => {
      h.tables.webhook_events.push({ id: key, source: "billing-alert", external_event_id: key });
      return true;
    });
  });

  it("a cancel: what he did stands", async () => {
    await send();
    await cancelOnCal();
    expect(pay()).toEqual(["held", "canceled"]);
    letGo();
    await cancelOnCal();
    stands();
  });

  it("a move: what he did stands, and a later move still holds it", async () => {
    await send();
    const first = at(3 * DAY);
    await moveOnCal("u2", "u", first);
    expect(pay()).toEqual(["held", "moved"]);
    letGo();
    await moveOnCal("u2", "u", first);
    stands();
    await moveOnCal("u3", "u2", at(4 * DAY));
    expect(pay()).toEqual(["held", "moved"]);
    letGo();
    // and one under the same id, to another time
    await moveOnCal("u3", "u2", at(5 * DAY));
    expect(pay()).toEqual(["held", "moved"]);
  });
});

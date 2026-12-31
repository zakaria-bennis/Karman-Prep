import { beforeEach, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  again: vi.fn(async () => {}),
  sent: vi.fn(async () => {}),
  refused: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    untypedAdmin: () => {
      const f = fakeSupabase((op) => t.answer(op));
      t.ops = f.ops;
      return f.client;
    },
  };
});
vi.mock("./again", () => ({ sendAgain: t.again }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  deserializeEmailArgs: (p: object) => ({ ...p, start: new Date("2026-12-30T23:00:00Z") }),
  markFailedEmailSucceeded: t.sent,
  recordFailedEmailRetryOutcome: t.refused,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: vi.fn(),
  sendBookingCancellation: vi.fn(),
  sendBookingReschedule: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingById: async () => ({ status: "canceled", scheduled_start: "2026-12-30T23:00:00Z" }),
  updateBooking: vi.fn(),
}));
import { sendGivenUp } from "./waiting";

const row = { id: "e1", kind: "mail", payload: { to: "a@example.com" }, booking_id: null };
beforeEach(() => {
  vi.clearAllMocks();
  t.answer = () => ({ data: row });
});

it("takes the row before it sends, and marks it sent", async () => {
  expect(await sendGivenUp("e1")).toBe("sent");
  expect(t.ops[0]).toMatchObject({ action: "update", payload: { given_up_at: null, attempts: 4 } });
  expect(t.sent).toHaveBeenCalledWith("e1");
});

it("sends nothing when somebody else took it, or a newer one waits", async () => {
  t.answer = () => ({ data: null });
  expect(await sendGivenUp("e1")).toBe("gone");
  t.answer = () => ({ error: { code: "23505", message: "duplicate" } });
  expect(await sendGivenUp("e1")).toBe("gone");
  expect(t.again).not.toHaveBeenCalled();
});

it("gives it up again with the new reason when it is refused", async () => {
  t.again.mockRejectedValueOnce(new Error("That address does not exist."));
  expect(await sendGivenUp("e1")).toEqual({ failed: "That address does not exist." });
  expect(t.refused).toHaveBeenCalledWith(expect.objectContaining({ id: "e1", priorAttempts: 4 }));
  expect(t.sent).not.toHaveBeenCalled();
});

it("says nothing of a session that was canceled since", async () => {
  t.answer = () => ({ data: { ...row, kind: "booking_confirmation", booking_id: "b1" } });
  expect(await sendGivenUp("e1")).toBe("over");
  expect(t.sent).toHaveBeenCalledWith("e1");
});

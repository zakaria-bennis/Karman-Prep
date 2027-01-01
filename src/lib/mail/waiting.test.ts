import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  again: vi.fn(async () => true),
  sent: vi.fn(async () => {}),
  refused: vi.fn(async () => {}),
  confirm: vi.fn(async () => {}),
  booking: {} as Record<string, unknown>,
  keep: vi.fn(async () => {}),
  on: new Set<string>(),
  stopped: [] as string[],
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
  deserializeEmailArgs: (p: object) => ({
    ...p,
    start: new Date(String((p as { start?: string }).start)),
  }),
  markFailedEmailSucceeded: t.sent,
  recordFailedEmailRetryOutcome: t.refused,
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: t.confirm,
  sendBookingCancellation: vi.fn(),
  sendBookingReschedule: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingById: async () => t.booking,
  updateBooking: t.keep,
}));
vi.mock("./post", () => ({ mailsOn: async () => t.on }));
vi.mock("./stops", async (real) => ({
  ...(await real<typeof import("./stops")>()),
  stoppedBy: async () => t.stopped,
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

describe("an email about a session", () => {
  const later = new Date(Date.now() + 86_400_000).toISOString();
  const before = new Date(Date.now() - 3_600_000).toISOString();
  const press = (start: string, booking: Record<string, unknown>) => {
    t.booking = { status: "scheduled", scheduled_start: start, ...booking };
    t.answer = () => ({
      data: { ...row, kind: "booking_confirmation", booking_id: "b1", payload: { start } },
    });
    return sendGivenUp("e1");
  };

  it("goes while the session is still to come", async () => {
    expect(await press(later, {})).toBe("sent");
    expect(t.confirm).toHaveBeenCalledOnce();
  });
  it("says nothing of one canceled, begun, or told of already", async () => {
    expect(await press(later, { status: "canceled" })).toBe("over");
    expect(await press(before, {})).toBe("over");
    expect(await press(later, { confirmation_email_sent: true })).toBe("over");
    expect(t.confirm).not.toHaveBeenCalled();
    // it leaves the queue, so Today does not ask again
    expect(t.sent).toHaveBeenCalledTimes(3);
  });
  it("is not sent twice when the session could not be marked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    t.keep.mockRejectedValueOnce(new Error("down"));
    expect(await press(later, {})).toBe("sent");
    expect(t.refused).not.toHaveBeenCalled();
  });
});

it("asks the switch and the reader again: both may have said no while it waited", async () => {
  const id = "student/week";
  t.answer = (op) =>
    op.table === "mail_log"
      ? { data: { user_id: "u1" } }
      : { data: { ...row, payload: { id, key: "k1", to: "a@example.com" } } };
  t.on = new Set();
  expect(await sendGivenUp("e1")).toBe("off");
  t.on = new Set([id]);
  t.stopped = [id];
  expect(await sendGivenUp("e1")).toBe("stopped");
  expect(t.again).not.toHaveBeenCalled();
  t.stopped = [];
  expect(await sendGivenUp("e1")).toBe("sent");
  // let go, since what it said is no longer so (own-over.ts)
  t.again.mockResolvedValueOnce(false);
  expect(await sendGivenUp("e1")).toBe("over");
});

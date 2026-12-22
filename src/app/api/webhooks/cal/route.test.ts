// The Cal.com webhook: signed requests only, and an event whose booking or people could not be read is
// answered 500, so it is sent again instead of being lost.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  bookingThrows: false,
  peopleError: null as null | { message: string },
}));

vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingConfirmation: vi.fn(),
  sendBookingCancellation: vi.fn(),
  sendBookingReschedule: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  enqueueFailedEmail: vi.fn(),
  serializeEmailArgs: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/tokens", () => ({
  consumeTokenForBooking: vi.fn(),
  releaseTokenFromBooking: vi.fn(),
}));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  findBookingByCalUid: vi.fn(async () => {
    if (m.bookingThrows) throw new Error("the database did not answer");
    return { id: "b1", student_id: "s1", tutor_id: "t1", status: "scheduled" };
  }),
  isWithinCancellationWindow: vi.fn(),
  shouldForfeitCredit: vi.fn(),
  updateBooking: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const answer = { data: m.peopleError ? null : [], error: m.peopleError };
      const query = {
        select: () => query,
        eq: () => (table === "parent_student_links" ? Promise.resolve(answer) : query),
        maybeSingle: async () => ({
          data: m.peopleError ? null : { id: "u1", email: "a@example.invalid" },
          error: m.peopleError,
        }),
      };
      return query;
    },
  }),
}));

import { POST } from "./route";

const SECRET = "cal-secret";
function request(signature?: string) {
  const raw = JSON.stringify({ triggerEvent: "MEETING_ENDED", payload: { uid: "uid-1" } });
  return new Request("https://example.test/api/webhooks/cal", {
    method: "POST",
    body: raw,
    headers: {
      "x-cal-signature-256": signature ?? createHmac("sha256", SECRET).update(raw).digest("hex"),
    },
  });
}

beforeEach(() => {
  vi.stubEnv("CAL_WEBHOOK_SECRET", SECRET);
  m.bookingThrows = false;
  m.peopleError = null;
});
afterEach(() => vi.unstubAllEnvs());

it("refuses a wrong signature", async () => {
  expect((await POST(request("00".repeat(32)))).status).toBe(401);
});

it("takes a signed event", async () => {
  expect((await POST(request())).status).toBe(200);
});

it("asks for the event again when the booking could not be read", async () => {
  m.bookingThrows = true;
  expect((await POST(request())).status).toBe(500);
});

it("asks for the event again when the people on it could not be read", async () => {
  m.peopleError = { message: "timeout" };
  expect((await POST(request())).status).toBe(500);
});

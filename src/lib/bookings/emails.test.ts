// An email a session owes is never lost: refused by the provider and by the queue, it is given back, so whoever comes
// next sends it. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  send: vi.fn(),
  queue: vi.fn(),
  claims: new Set<string>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({
  sendBookingCancellation: h.send,
  sendBookingConfirmation: h.send,
  sendBookingReschedule: h.send,
}));
vi.mock("@/lib/integrations/resend/email-queue", () => ({
  enqueueFailedEmail: h.queue,
  serializeEmailArgs: (a: unknown) => a,
}));
vi.mock("@/lib/billing/alerts", () => ({
  claimOnce: async (key: string) => !h.claims.has(key) && !!h.claims.add(key),
  releaseClaim: async (key: string) => void h.claims.delete(key),
}));

import type { BookingRow } from "@/lib/supabase/queries/bookings";
import {
  emailBooked,
  emailCanceled,
  emailMoved,
  loadBookingPeople,
  type BookingPeople,
} from "./emails";

const booking = {
  id: "b1",
  cal_booking_uid: null,
  student_id: "leo",
  tutor_id: "priya",
  scheduled_start: "2027-01-06T18:00:00Z",
  scheduled_end: "2027-01-06T19:00:00Z",
  cancellation_email_sent: false,
  confirmation_email_sent: false,
} as BookingRow;
const person = (id: string) => ({
  id,
  email: `${id}@example.invalid`,
  first_name: id,
  last_name: null,
  time_zone: null,
});
const people: BookingPeople = {
  student: person("leo"),
  tutor: person("priya"),
  parentEmails: [],
  parentZones: {},
};
const all = {
  canceled: () =>
    emailCanceled(booking, people, null, { late: false, forfeit: false, by: "tutor" }),
  booked: () => emailBooked(booking, people, null),
  moved: () => emailMoved(booking, people, null, new Date("2027-01-05T18:00:00Z")),
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  h.claims.clear();
  h.client = memorySupabase({ bookings: [{ ...booking }] }).client;
});

describe.each(Object.entries(all))("the %s email", (_what, tell) => {
  it("goes out once", async () => {
    await tell();
    await tell();
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it("waits in the queue when it is refused, and is not sent twice", async () => {
    h.send.mockRejectedValueOnce(new Error("refused"));
    await tell();
    await tell();
    expect(h.queue).toHaveBeenCalledTimes(1);
    expect(h.send).toHaveBeenCalledTimes(1);
  });

  it("is given back when the queue refuses it too, and the next one sends it", async () => {
    h.send.mockRejectedValueOnce(new Error("refused"));
    h.queue.mockRejectedValueOnce(new Error("no queue"));
    await expect(tell()).rejects.toThrow("no queue");
    await tell();
    expect(h.send).toHaveBeenCalledTimes(2);
  });
});

it("never writes to a family without a parent because the parents could not be read", async () => {
  const { client } = memorySupabase({
    users: [person("leo"), person("priya"), person("dana")],
    parent_student_links: [{ parent_user_id: "dana", student_user_id: "leo" }],
  });
  h.client = client;
  expect((await loadBookingPeople(booking))?.parentEmails).toEqual(["dana@example.invalid"]);
  const real = client.from.bind(client);
  let reads = 0;
  h.client = {
    from: (table: string) =>
      table === "users" && ++reads === 3
        ? { select: () => ({ in: async () => ({ data: null, error: { message: "down" } }) }) }
        : real(table),
  };
  await expect(loadBookingPeople(booking)).rejects.toThrow("down");
});

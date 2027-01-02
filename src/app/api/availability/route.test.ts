import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  userId: "user_student" as string | null,
  own: new Map<string, string>([["101", "t1"]]),
  getAvailability: vi.fn(async () => [{ start: "2027-01-05T15:00:00Z" }]),
  rows: {} as Record<string, Record<string, unknown>[]>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: m.userId }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(m.rows).client,
}));
vi.mock("@/lib/bookings/family", () => ({
  bookingFor: async () => ({
    studentUuid: "student-uuid",
    clerkId: "user_student",
    callerUuid: "student-uuid",
    byParent: false,
  }),
}));
vi.mock("@/lib/bookings/state", () => ({ ownTutorEventTypes: async () => m.own }));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  getActiveSubscription: async () => ({ tier: "private" }),
  canSelfBook: () => true,
}));
vi.mock("@/lib/integrations/cal", () => ({
  getAvailability: m.getAvailability,
  CalAdapterError: class extends Error {},
}));

import { memorySupabase } from "@/test/memory-supabase";
import { GET } from "./route";

const ask = (query: Record<string, string>) =>
  GET(
    new NextRequest(
      `https://example.invalid/api/availability?${new URLSearchParams({
        dateFrom: "2027-01-04T00:00:00.000Z",
        dateTo: "2027-01-11T00:00:00.000Z",
        ...query,
      })}`
    )
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.userId = "user_student";
  m.rows = { sessions: [], live_events: [] };
});

it("leaves out the hours the tutor teaches a class or a workshop", async () => {
  const at = (h: string) => ({ start: `2027-01-05T${h}:00Z` });
  const opens = async () => {
    m.getAvailability.mockResolvedValue(["15:00", "16:30", "17:00", "18:00", "20:00"].map(at));
    const res = await ask({ eventTypeId: "101" });
    return ((await res.json()) as { slots: { start: string }[] }).slots.map((s) =>
      s.start.slice(11, 16)
    );
  };
  const klass = (over = {}) => ({
    id: "c1",
    tutor_id: "t1",
    status: "scheduled",
    scheduled_start: "2027-01-05T17:00:00Z",
    scheduled_end: "2027-01-05T18:00:00Z",
    ...over,
  });
  const workshop = (over = {}) => ({
    id: "w1",
    host_user_id: "t1",
    cancelled_at: null,
    starts_at: "2027-01-05T20:00:00Z",
    ends_at: "2027-01-05T21:00:00Z",
    ...over,
  });
  m.rows = { sessions: [klass()], live_events: [workshop()] };
  // one that ends as the class begins, or begins as it ends, is free
  expect(await opens()).toEqual(["15:00", "18:00"]);
  // another tutor's, and ones called off, take nothing
  m.rows = {
    sessions: [klass({ tutor_id: "t2" }), klass({ id: "c2", status: "cancelled" })],
    live_events: [workshop({ cancelled_at: "2027-01-01T00:00:00Z" })],
  };
  expect(await opens()).toHaveLength(5);
});

describe("free times are for the student's own tutor", () => {
  it("answers for the tutor the student is with", async () => {
    const res = await ask({ eventTypeId: "101" });
    expect(res.status).toBe(200);
    expect(m.getAvailability).toHaveBeenCalledTimes(1);
  });

  it("refuses another tutor's calendar and never asks Cal.com for it", async () => {
    const res = await ask({ eventTypeId: "999" });
    expect(res.status).toBe(403);
    expect(m.getAvailability).not.toHaveBeenCalled();
  });

  it("refuses dates that are not dates, and a window longer than three months", async () => {
    expect((await ask({ eventTypeId: "101", dateFrom: "yesterday" })).status).toBe(400);
    expect((await ask({ eventTypeId: "101", dateTo: "2028-01-11T00:00:00.000Z" })).status).toBe(
      400
    );
    expect(m.getAvailability).not.toHaveBeenCalled();
  });

  it("answers nothing signed out", async () => {
    m.userId = null;
    expect((await ask({ eventTypeId: "101" })).status).toBe(401);
  });
});

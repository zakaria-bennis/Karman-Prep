import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  userId: "user_student" as string | null,
  own: new Set<string>(["101"]),
  getAvailability: vi.fn(async () => [{ start: "2027-01-05T15:00:00Z" }]),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: m.userId }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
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

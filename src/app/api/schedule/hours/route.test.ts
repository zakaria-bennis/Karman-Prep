import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  cohort: new Set<string>(),
  planIds: ["private-10"] as string[],
  saleEnds: null as Date | null,
  open: vi.fn(async () => ({
    intent: { client_secret: "secret", id: "pi_1", amount: 100 },
    card: null,
  })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/schedule/hours", () => ({
  hoursSalesOpen: () => true,
  openHoursPayment: m.open,
  hoursPaid: vi.fn(),
  setHours: vi.fn(),
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => m.cohort.has(clerkId),
  packageSaleEndsFor: async () => m.saleEnds,
  paidInTime: (ends: Date | null, at: Date) => !ends || at.getTime() < ends.getTime(),
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planIds: m.planIds }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { email: "ava@example.com", role: "student" } }),
        }),
      }),
    }),
  }),
}));

import { POST } from "./route";

const post = () =>
  POST(
    new Request("http://localhost/api/schedule/hours", {
      method: "POST",
      body: JSON.stringify({ hours: 2 }),
    }) as never
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.cohort = new Set();
  m.planIds = ["private-10"];
  m.saleEnds = null;
});

describe("extra hours from the Schedule", () => {
  it("MEDIUM 4: are refused to a Cohort student before any payment opens", async () => {
    m.cohort = new Set(["user_1"]);
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("Private hours aren't offered with the Cohort.");
    expect(m.open).not.toHaveBeenCalled();
  });

  it("are refused without an active Private 10 or 20, before any payment opens", async () => {
    for (const planIds of [["free"], ["pro"], ["practice"]]) {
      m.planIds = planIds;
      const res = await post();
      expect(res.status).toBe(403);
      expect((await res.json()).error).toBe("Extra hours come with Private 10 and Private 20.");
    }
    expect(m.open).not.toHaveBeenCalled();
  });

  it("are refused once the SAT day has started in Central, though Private is still active", async () => {
    m.saleEnds = new Date(Date.now() - 60_000);
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/SAT date on the profile has passed/);
    expect(m.open).not.toHaveBeenCalled();
  });

  it("open for a Private student whose SAT is still ahead, or who has none", async () => {
    m.planIds = ["private-20"];
    m.saleEnds = new Date(Date.now() + 86_400_000);
    expect((await post()).status).toBe(200);
    m.saleEnds = null;
    expect((await post()).status).toBe(200);
    expect(m.open).toHaveBeenCalledTimes(2);
  });
});

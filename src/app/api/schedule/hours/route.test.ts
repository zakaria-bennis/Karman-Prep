import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  cohort: new Set<string>(),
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
}));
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
});

describe("extra hours from the Schedule", () => {
  it("MEDIUM 4: are refused to a Cohort student before any payment opens", async () => {
    m.cohort = new Set(["user_1"]);
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("Private hours aren't offered with the Cohort.");
    expect(m.open).not.toHaveBeenCalled();
  });

  it("open for anyone else", async () => {
    expect((await post()).status).toBe(200);
    expect(m.open).toHaveBeenCalled();
  });
});

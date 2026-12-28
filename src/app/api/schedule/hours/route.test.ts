import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  cohort: new Set<string>(),
  planIds: ["private-10"] as string[],
  saleEnds: null as Date | null,
  bought: false,
  readFails: false,
  open: vi.fn(async () => ({
    intent: { client_secret: "secret", id: "pi_1", amount: 100 },
    card: null,
  })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_1" }) }));
const paid = vi.hoisted(() => vi.fn());
vi.mock("@/lib/schedule/hours", () => ({
  hoursSalesOpen: () => true,
  openHoursPayment: m.open,
  hoursPaid: paid,
  setHours: vi.fn(),
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async (clerkId: string) => m.cohort.has(clerkId),
  packageSaleEndsFor: async () => m.saleEnds,
  holdsPrivatePurchase: async () => {
    if (m.readFails) throw new Error("Synthetic read failure");
    return m.bought;
  },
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

import { GET, POST } from "./route";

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
  m.bought = false;
  m.readFails = false;
});
const DAY = 86_400_000;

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
      expect((await res.json()).error).toBe("Extra hours are for students on a Private plan.");
    }
    expect(m.open).not.toHaveBeenCalled();
  });

  it("on the SAT day itself (sale over, date not passed): refused with the sheet's plain words", async () => {
    // at noon in Chicago: late in the evening there, the day of "a minute ago" is already over by the clock in UTC
    vi.useFakeTimers({ now: new Date("2026-12-05T18:00:00Z"), toFake: ["Date"] });
    m.saleEnds = new Date(Date.now() - 60_000); // the SAT day began a minute ago
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("The payment could not be opened.");
    vi.useRealTimers();
    expect(m.open).not.toHaveBeenCalled();
  });

  it("once the SAT date has passed, Private still counting until noon UTC: set the next date", async () => {
    m.saleEnds = new Date(Date.now() - 2 * DAY);
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/SAT date on the profile has passed/);
  });

  it("LOW 4: bought Private, its SAT date passed and access over: set the next date, not W3", async () => {
    m.planIds = ["free"];
    m.bought = true;
    m.saleEnds = new Date(Date.now() - 2 * DAY);
    const res = await post();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/SAT date on the profile has passed/);
    // never bought (or refunded): W3
    m.bought = false;
    expect((await (await post()).json()).error).toBe(
      "Extra hours are for students on a Private plan."
    );
    expect(m.open).not.toHaveBeenCalled();
  });

  it("LOW 3: a plan that cannot be read: the sheet's own words, nothing opened", async () => {
    m.readFails = true;
    const res = await post();
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("The payment could not be opened.");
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

describe("the sheet asking whether its payment went through", () => {
  const get = () =>
    GET(
      Object.assign(new Request("http://localhost/api/schedule/hours?intent=pi_1"), {
        nextUrl: new URL("http://localhost/api/schedule/hours?intent=pi_1"),
      }) as never
    );

  it("a Cohort seat: says no hours and a refund", async () => {
    paid.mockResolvedValue({ refused: "cohort-refund" });
    expect((await (await get()).json()).said).toMatch(/We'll refund this payment/);
  });

  it("a payment that went back: says the page adds no hours", async () => {
    paid.mockResolvedValue({ refused: "payment-returned" });
    const said = await (await get()).json();
    expect(said).toMatchObject({ paid: false });
    expect(said.said).toMatch(/this page adds no hours/);
  });

  it("in time: the hours", async () => {
    paid.mockResolvedValue({ hours: 2 });
    expect(await (await get()).json()).toEqual({ paid: true, hours: 2 });
  });
});

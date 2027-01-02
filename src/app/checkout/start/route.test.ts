// When checkout breaks on the way to payment, Billing is told so and keeps the plan picked; a refusal
// or a plain return says nothing (website sweep, 2026-12-09).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ start: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_invented" }) }));
const made = vi.hoisted(() => vi.fn(async () => "u1"));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: made }));
vi.mock("@/lib/checkout/origin", () => ({ visitorOrigin: () => "https://karmanprep.test" }));
vi.mock("@/lib/integrations/stripe/start-checkout", () => ({
  startCheckout: m.start,
  NO_EMAIL: "No email address found",
}));

import { GET } from "./route";

const go = async (query = "plan=pro&term=quarter") => {
  const url = new URL(`https://karmanprep.test/checkout/start?${query}`);
  const res = await GET({ nextUrl: url } as never);
  return new URL(res.headers.get("location")!);
};

describe("GET /checkout/start when checkout does not open", () => {
  beforeEach(() => {
    m.start.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("says it failed when Stripe or our side throws, with the plan and term kept", async () => {
    m.start.mockRejectedValue(new Error("Stripe is down"));
    const to = await go();
    expect(to.pathname).toBe("/billing");
    expect(to.searchParams.get("plan")).toBe("pro");
    expect(to.searchParams.get("term")).toBe("quarter");
    expect(to.searchParams.get("said")).toBe("checkout-failed");
    // never the error itself
    expect(to.search).not.toMatch(/Stripe|down/);
  });

  it("says it failed when Stripe returns no checkout link (a 5xx)", async () => {
    m.start.mockResolvedValue({
      ok: false,
      status: 500,
      error: "Stripe returned no checkout link",
    });
    expect((await go()).searchParams.get("said")).toBe("checkout-failed");
  });

  it("says it failed when the account has no email to give Stripe (a 400 from our side)", async () => {
    m.start.mockResolvedValue({ ok: false, status: 400, error: "No email address found" });
    expect((await go()).searchParams.get("said")).toBe("checkout-failed");
  });

  it.each([
    [403, "Cohort seats are held after a call with Karman."],
    [400, "That plan is not sold here"],
  ])("says nothing for a %i refusal", async (status, error) => {
    m.start.mockResolvedValue({ ok: false, status, error });
    const to = await go();
    expect(to.pathname).toBe("/billing");
    expect(to.searchParams.has("said")).toBe(false);
  });

  it("says nothing for a refusal (already on a plan), which is not a failure", async () => {
    m.start.mockResolvedValue({ ok: false, status: 409, error: "You already have a plan." });
    const to = await go();
    expect(to.pathname).toBe("/billing");
    expect(to.searchParams.get("plan")).toBe("pro");
    expect(to.searchParams.has("said")).toBe(false);
  });

  it("follows a refusal's own page, with no failure mark", async () => {
    m.start.mockResolvedValue({
      ok: false,
      status: 409,
      error: "x",
      redirect: "/dashboard/parent",
    });
    const to = await go();
    expect(to.pathname).toBe("/dashboard/parent");
    expect(to.searchParams.has("said")).toBe(false);
  });

  it("goes to the payment page when it opens", async () => {
    m.start.mockResolvedValue({ ok: true, url: "https://checkout.stripe.test/c/pay" });
    const to = await go();
    expect(to.host).toBe("checkout.stripe.test");
    expect(to.searchParams.has("said")).toBe(false);
    // the account that pays has a record by the time it is back
    expect(made).toHaveBeenCalledWith("user_invented");
  });
});

// Stripe's page for a plan opens only for the account that pays for it, whatever id is sent.
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  ctx: {
    viewer: { clerkId: "me", email: null },
    isAdmin: false,
    viewingAs: false,
    children: [] as unknown[],
  },
  isPayer: vi.fn(),
  url: vi.fn(async () => "https://stripe.test/portal"),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/billing-portal/stripe", () => ({ isPayer: h.isPayer, customerPortalUrl: h.url }));
vi.mock("@/lib/parent/server", () => ({ requireParentContext: async () => h.ctx }));
vi.mock("@/lib/parent/still-paying", () => ({ stillPaying: vi.fn() }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { stripe_customer_id: "cus_1" }, error: null }),
        }),
      }),
    }),
  }),
}));
import { stillPaying } from "@/lib/parent/still-paying";
import { openPaidPlanAction, stillPayingAction } from "./paying-actions";

const ID = "00000000-0000-4000-8000-0000000000aa";
beforeEach(() => vi.clearAllMocks());

it("refuses someone who does not pay, and a made-up id", async () => {
  h.isPayer.mockResolvedValueOnce(false);
  expect((await openPaidPlanAction(ID)).ok).toBe(false);
  expect((await openPaidPlanAction("x")).ok).toBe(false);
  expect(h.url).not.toHaveBeenCalled();
});

it("opens for the payer, with the way to cancel", async () => {
  h.isPayer.mockResolvedValueOnce(true);
  expect(await openPaidPlanAction(ID)).toEqual({ ok: true, url: "https://stripe.test/portal" });
  expect(h.url).toHaveBeenCalledWith("cus_1", expect.any(String), { cancel: true });
});

it("is refused while an admin views as the parent", async () => {
  h.ctx.viewingAs = true;
  expect((await openPaidPlanAction(ID)).ok).toBe(false);
  expect(h.isPayer).not.toHaveBeenCalled();
  h.ctx.viewingAs = false;
});

it("still lists the plan of a student who connected while the page was open", async () => {
  h.ctx.children = [
    { id: "a", clerkId: "kid-a" },
    { id: "b", clerkId: "kid-b" },
  ];
  vi.mocked(stillPaying).mockResolvedValue([]);
  await stillPayingAction(["a"]);
  expect(stillPaying).toHaveBeenCalledWith(h.ctx.viewer, ["kid-a"]);
  h.ctx.children = [];
});

// A family's link into Stripe's billing page offers the card and invoices only, never Stripe's own
// "Cancel plan" or plan switch (billing test, 2026-12-17): a renewing plan is ended and changed on
// Karman's own billing page. A school's link keeps its cancel (its plan has no other page).
import { beforeEach, describe, expect, it, vi } from "vitest";

const stripe = vi.hoisted(() => ({
  billingPortal: {
    configurations: { list: vi.fn(), create: vi.fn() },
    sessions: {
      create: vi.fn(async (_p: { configuration?: string }) => ({
        url: "https://billing.stripe.test/s",
      })),
    },
  },
}));
let configs: { id: string; metadata: Record<string, string>; is_default?: boolean }[] = [];

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  configs = [];
  stripe.billingPortal.configurations.list.mockImplementation(() => ({
    data: configs,
    autoPagingToArray: async () => configs,
  }));
  stripe.billingPortal.configurations.create.mockImplementation(async (p) => ({
    id: "bpc_new",
    ...p,
  }));
});

describe("a family's billing link", () => {
  it("is made with no cancel and no plan switch, and marked to be found again", async () => {
    const { customerPortalUrl } = await import("./stripe");
    expect(await customerPortalUrl("cus_1", "/dashboard/parent", { cancel: false })).toBe(
      "https://billing.stripe.test/s"
    );
    const made = stripe.billingPortal.configurations.create.mock.calls[0][0];
    expect(made.features.subscription_cancel).toEqual({ enabled: false });
    expect(made.features.subscription_update).toEqual({ enabled: false });
    expect(made.features.payment_method_update).toEqual({ enabled: true });
    expect(made.features.invoice_history).toEqual({ enabled: true });
    expect(made.metadata).toEqual({ karman_portal: "no-cancel" });
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ customer: "cus_1", configuration: "bpc_new" })
    );
  });

  it("uses the one already made, never another with a cancel", async () => {
    configs = [
      { id: "bpc_default", metadata: {} },
      { id: "bpc_family", metadata: { karman_portal: "no-cancel" } },
    ];
    const { noCancelConfiguration } = await import("./stripe");
    expect(await noCancelConfiguration()).toBe("bpc_family");
    expect(stripe.billingPortal.configurations.create).not.toHaveBeenCalled();
  });

  it("a school's link keeps the configuration with its cancel", async () => {
    configs = [{ id: "bpc_default", metadata: {} }];
    const { customerPortalUrl } = await import("./stripe");
    await customerPortalUrl("cus_school", "/school/billing", { cancel: true });
    expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ configuration: "bpc_default" })
    );
  });

  it("a cancel link never takes the family's no-cancel setup, even listed first; the default wins", async () => {
    configs = [
      { id: "bpc_family", metadata: { karman_portal: "no-cancel" } },
      { id: "bpc_other", metadata: {} },
      { id: "bpc_default", metadata: {}, is_default: true },
    ];
    const { customerPortalUrl } = await import("./stripe");
    await customerPortalUrl("cus_1", "/dashboard/parent", { cancel: false });
    await customerPortalUrl("cus_school", "/school/billing", { cancel: true });
    expect(stripe.billingPortal.sessions.create.mock.calls.map((c) => c[0].configuration)).toEqual([
      "bpc_family",
      "bpc_default",
    ]);
  });

  it("with only the family's setup, a cancel link gets a new one with its cancel", async () => {
    configs = [{ id: "bpc_family", metadata: { karman_portal: "no-cancel" } }];
    const { portalConfiguration } = await import("./stripe");
    expect(await portalConfiguration()).toBe("bpc_new");
    const made = stripe.billingPortal.configurations.create.mock.calls[0][0];
    expect(made.features.subscription_cancel).toMatchObject({ enabled: true });
  });
});

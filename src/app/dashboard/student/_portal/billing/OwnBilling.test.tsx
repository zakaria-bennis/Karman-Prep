// @vitest-environment jsdom
// Karman's own billing page (design A): the plan and its next payment, a cancel that asks why and
// can be taken back, and a plain sentence when Stripe fails, with the page still usable.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BillingView } from "@/lib/portal/billing-model";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
const m = vi.hoisted(() => ({
  details: vi.fn(),
  cancel: vi.fn(),
  keep: vi.fn(),
}));
vi.mock("@/lib/portal/billing-actions", () => ({
  actionBillingDetails: m.details,
  actionCancelPlan: m.cancel,
  actionKeepPlan: m.keep,
  actionCardSetup: vi.fn(),
  actionCardSaved: vi.fn(),
}));

const { OwnBilling } = await import("./OwnBilling");

const VIEW: BillingView = {
  planId: "practice",
  term: "month",
  price: "$39 a month",
  status: "active",
  renewsOn: "2027-01-04T12:00:00Z",
  endsOn: null,
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  receipts: [],
  trouble: false,
};

const show = () => render(<OwnBilling real dark={false} fallback={<p>Plan card</p>} />);

beforeEach(() => {
  m.details.mockResolvedValue({ ok: true, view: VIEW });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("own billing page", () => {
  it("shows the plan, the next payment and the card", async () => {
    show();
    expect(await screen.findByText("January 4, 2027")).toBeTruthy();
    expect(screen.getByText("Visa ending in 4242")).toBeTruthy();
  });

  it("asks for a reason, then cancels once, and Keep my plan takes it back", async () => {
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn });
    m.keep.mockResolvedValue({ ok: true, renewsOn: VIEW.renewsOn });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(screen.getByText("Pick a reason first.")).toBeTruthy();
    expect(m.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("My SAT is done"));
    const go = screen.getByRole("button", { name: "Cancel my plan" });
    fireEvent.click(go);
    fireEvent.click(go);
    expect(await screen.findByText("Done. Your plan ends on January 4, 2027.")).toBeTruthy();
    expect(m.cancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    expect(await screen.findByText("Kept. Your plan renews on January 4, 2027.")).toBeTruthy();
    expect(m.keep).toHaveBeenCalledTimes(1);
  });

  it("says so when the cancel fails, and stays on the cancel step", async () => {
    m.cancel.mockResolvedValue({
      ok: false,
      error: "That didn't go through, and your plan hasn't changed. Try again.",
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByText("It costs too much"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(await screen.findByText(/your plan hasn't changed/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel my plan" })).toBeTruthy();
  });

  it("keeps the Plan card when billing cannot be read", async () => {
    m.details.mockResolvedValue({ ok: false, error: "Your billing didn't load." });
    show();
    expect(await screen.findByText("Your billing didn't load.")).toBeTruthy();
    expect(screen.getByText("Plan card")).toBeTruthy();
  });
});

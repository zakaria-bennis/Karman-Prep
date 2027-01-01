// @vitest-environment jsdom
// A new length beside another device: a plan canceled there is read again, and no old "Done" stays beside the refusal.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { BillingView } from "@/lib/portal/billing-model";
import { WORDS, dayOf } from "./words";

const m = vi.hoisted(() => ({ details: vi.fn(), change: vi.fn(), cancel: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/portal/billing-actions", () => ({
  actionBillingDetails: m.details,
  actionCancelPlan: m.cancel,
  actionKeepPlan: vi.fn(),
  actionCardSetup: vi.fn(),
  actionCardSaved: vi.fn(),
}));
vi.mock("@/lib/portal/term-actions", () => ({ actionChangeTerm: m.change }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

const { OwnBilling } = await import("./OwnBilling");
const VIEW: BillingView = {
  ...{ planId: "pro", term: "month", price: "$99 a month", status: "active" },
  ...{ renewsOn: "2027-02-04T12:00:00Z", endsOn: null, paidThrough: null, receipts: [] },
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  ...{ trouble: false, dueCents: null, dueInvoice: null, payer: true },
};
const reads = (view: BillingView) => m.details.mockResolvedValue({ ok: true, view });
const press = async (name: string) => fireEvent.click(await screen.findByRole("button", { name }));

it("starts at the plan's own length for a keyboard, and a refusal shows the plan as it is now", async () => {
  const quarter = () => screen.getByRole("radio", { name: /every 3 months/ });
  reads(VIEW);
  m.change.mockResolvedValueOnce({ ok: true });
  render(<OwnBilling real dark={false} fallback={null} />);
  await press(WORDS.lengthChange);
  expect(document.activeElement).toBe(screen.getByRole("radio", { checked: true }));
  fireEvent.click(quarter());
  reads({ ...VIEW, nextTerm: "quarter" });
  await press(WORDS.lengthSave);
  const done = WORDS.doneLength(dayOf(VIEW.renewsOn!));
  await screen.findByText(done);

  m.change.mockResolvedValueOnce({ ok: false, error: "made up" });
  await press(WORDS.lengthChange);
  fireEvent.click(screen.getAllByRole("radio")[0]);
  reads({ ...VIEW, renewsOn: null, endsOn: "2027-02-04T12:00:00Z" });
  await press(WORDS.lengthSave);
  await screen.findByText(WORDS.lengthEnded);
  expect(screen.queryByText(done)).toBeNull();
  expect(screen.getByText("Plan ends")).toBeTruthy();
});

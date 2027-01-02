// @vitest-environment jsdom
// A new length beside another device: a plan canceled there is read again, and no old "Done" stays beside the refusal.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  const changed = vi.fn();
  render(<OwnBilling real dark={false} fallback={null} onPlanChanged={changed} />);
  await press(WORDS.lengthChange);
  expect(document.activeElement).toBe(screen.getByRole("radio", { checked: true }));
  fireEvent.click(quarter());
  reads({ ...VIEW, nextTerm: "quarter" });
  await press(WORDS.lengthSave);
  const done = WORDS.doneLength(dayOf(VIEW.renewsOn!));
  await screen.findByText(done);
  // the rest of the page hears of it (the warning before disconnecting names the plan's end)
  expect(changed).toHaveBeenCalledTimes(1);

  m.change.mockResolvedValueOnce({ ok: false, error: "made up" });
  await press(WORDS.lengthChange);
  fireEvent.click(screen.getAllByRole("radio")[0]);
  reads({ ...VIEW, renewsOn: null, endsOn: "2027-02-04T12:00:00Z" });
  await press(WORDS.lengthSave);
  await screen.findByText(WORDS.lengthEnded);
  expect(screen.queryByText(done)).toBeNull();
  expect(changed).toHaveBeenCalledTimes(2);
  expect(screen.getByText("Plan ends")).toBeTruthy();
});

it("names the sum of a last payment that a Cohort seat cuts short", async () => {
  cleanup();
  reads({ ...VIEW, nextCents: 3714, cohortEndsOn: "2027-02-15T12:00:00Z" });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(`$37.14 on ${dayOf(VIEW.renewsOn!)}`);
});

it("a canceled plan offered again names the day a waiting Cohort seat ends it", async () => {
  cleanup();
  const day = "2027-02-15T12:00:00Z";
  reads({ ...VIEW, renewsOn: null, endsOn: VIEW.renewsOn, keptUntil: day });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(new RegExp(`It then ends on ${dayOf(day)}, when your Cohort opens`));
  // with Stripe's sum, before the press: a first payment in the free days, and every payment until the seat
  cleanup();
  const kept = { ...VIEW, renewsOn: null, endsOn: VIEW.renewsOn, keptUntil: day, nextCents: 5988 };
  reads({ ...kept, status: "trialing", nextIsLast: true });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(
    new RegExp(`your first payment, \\$59\\.88, is on ${dayOf(VIEW.renewsOn!)}\\. It then ends on`)
  );
  cleanup();
  reads({ ...kept, term: "month", nextCents: 9900 });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(
    new RegExp(`your next payment, \\$99, is on .* It's billed every month until ${dayOf(day)}`)
  );
});

it("says that a monthly plan is billed again before a Cohort seat ends it", async () => {
  cleanup();
  reads({ ...VIEW, term: "month", cohortEndsOn: "2027-03-15T12:00:00Z" });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(/It's billed every month until then, and the last payment covers only/);
  cleanup();
  // one short payment only
  reads({
    ...VIEW,
    term: "month",
    nextCents: 3714,
    nextIsLast: true,
    cohortEndsOn: "2027-02-15T12:00:00Z",
  });
  render(<OwnBilling real dark={false} fallback={null} />);
  await screen.findByText(/The last payment before then covers only the days left/);
});

it("says that a waiting Cohort seat ends a shorter length, before 12 months are changed to one", async () => {
  cleanup();
  const ends = "Your Cohort opens on February 15. This plan ends that day.";
  const year = { ...VIEW, term: "year", status: "trialing", shorterEnds: ends } as BillingView;
  reads(year);
  render(<OwnBilling real dark={false} fallback={null} />);
  await press(WORDS.lengthChange);
  expect(screen.queryByText(WORDS.lengthOneWay, { exact: false })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: /every 3 months/ }));
  expect(screen.getByText(`${ends} ${WORDS.lengthOneWay}`)).toBeTruthy();
});

// @vitest-environment jsdom
// Karman's own billing page (design A): the plan and its next payment, a cancel that asks why and
// can be taken back, and a plain sentence when Stripe fails, with the page still usable.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import kit from "@/components/portal-kit/kit.module.css";
import { planPrice, type BillingView } from "@/lib/portal/billing-model";
import { dayMark, sayDays } from "@/lib/dates/reader-day";
import { WORDS } from "./words";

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
  actionCardSetup: vi.fn(async () => ({ ok: false, error: "The card form didn't open." })),
  actionCardSaved: vi.fn(),
}));
// The worst case for a slide: it never runs. Each view is drawn exactly as its first frame
// (`initial`), so anything that starts hidden stays hidden. The page must still show.
const motionState = vi.hoisted(() => ({ still: false }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => motionState.still }));
vi.mock("framer-motion", async () => {
  const { createElement } = await import("react");
  type P = { initial?: unknown; animate?: unknown; transition?: unknown } & Record<string, unknown>;
  return {
    motion: {
      div: ({ initial, animate: _a, transition: _t, ...rest }: P) =>
        createElement("div", { ...rest, style: initial || undefined }),
    },
  };
});

vi.mock("@/lib/portal/term-actions", () => ({
  actionChangeTerm: vi.fn(async () => ({ ok: true })),
}));

const { OwnBilling } = await import("./OwnBilling");
const { actionCardSetup } = await import("@/lib/portal/billing-actions");

const VIEW: BillingView = {
  planId: "pro",
  term: "quarter",
  price: "$199 every 3 months",
  status: "active",
  renewsOn: "2027-01-04T12:00:00Z",
  endsOn: null,
  paidThrough: null,
  card: { brand: "visa", last4: "4242", expMonth: 8, expYear: 2028 },
  receipts: [],
  trouble: false,
  dueCents: null,
  dueInvoice: null,
  payer: true,
};

const show = () => render(<OwnBilling real dark={false} fallback={<p>Plan card</p>} />);

beforeEach(() => {
  motionState.still = false;
  m.details.mockResolvedValue({ ok: true, view: VIEW });
});

/** Whether anything around this text is drawn see-through. */
const hidden = (text: string) => {
  for (let el: HTMLElement | null = screen.getByText(text); el; el = el.parentElement)
    if (el.style?.opacity === "0") return true;
  return false;
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("own billing page", () => {
  it("keeps the plan as it is now, not as it was before a change of length in the free days", async () => {
    const ends = { ...VIEW, renewsOn: null, endsOn: VIEW.renewsOn };
    const year = { ...VIEW, term: "year", price: "$399 for 12 months" } as const;
    m.details.mockResolvedValueOnce({ ok: true, view: ends });
    m.details.mockResolvedValueOnce({ ok: true, view: year });
    m.keep.mockResolvedValue({ ok: true, renewsOn: VIEW.renewsOn });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Keep my plan" }));
    const said = await screen.findByText("Kept. Your one payment is on January 4, 2027.");
    expect(screen.getByText("$399 for 12 months")).toBeTruthy();
    // the answer is where the keyboard and the eyes are
    expect(document.activeElement).toContainElement(said);
  });

  it("Keep my plan, on a page left open while another tab canceled, shows that it still ends", async () => {
    m.details.mockResolvedValueOnce({ ok: true, view: VIEW });
    m.details.mockResolvedValueOnce({
      ok: true,
      view: { ...VIEW, renewsOn: null, endsOn: VIEW.renewsOn },
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    expect(await screen.findByText("Plan ends")).toBeInTheDocument();
    // and there it can really be kept
    expect(screen.getByRole("button", { name: "Keep my plan" })).toBeInTheDocument();
  });

  it("names the student to the parent who pays, on the plan and before a cancel", async () => {
    render(<OwnBilling real child="c1" name="Layla" dark={false} fallback={null} />);
    expect(await screen.findByText("Pro for Layla")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText(/^If you cancel, Layla's plan stays on until/)).toBeTruthy();
  });

  it("a card form that did not open offers to try again", async () => {
    show();
    fireEvent.click(await screen.findByText("Change"));
    expect(await screen.findByText("The card form didn't open.")).toBeTruthy();
    fireEvent.click(screen.getByText("Try again"));
    expect(screen.queryByText("The card form didn't open.")).toBeNull();
    expect(await screen.findByText("The card form didn't open.")).toBeTruthy();
    expect(actionCardSetup).toHaveBeenCalledTimes(2);
  });

  it("shows the plan, the next payment and the card", async () => {
    show();
    expect(await screen.findByText("January 4, 2027")).toBeTruthy();
    expect(screen.getByText("Visa ending in 4242")).toBeTruthy();
  });

  it.each([true, false])(
    "keeps the way on beside the plan once Stripe has answered (payer: %s)",
    async (payer) => {
      m.details.mockResolvedValue({ ok: true, view: { ...VIEW, payer } });
      const way = <a href="/reserve">Reserve a seat</a>;
      render(<OwnBilling real dark={false} fallback={<p>Plan card</p>} extra={way} />);
      await screen.findByText("January 4, 2027");
      const card = screen.getByText("Next payment").closest("section");
      expect(card).toContainElement(screen.getByRole("link", { name: "Reserve a seat" }));
    }
  );

  it("says before and after a cancel that Pro from a school or tutor stays, else what it does to the guarantee", async () => {
    const stays = { from: "school", until: "2027-12-31" };
    const line = "The Pro from your school stays on until December 31, 2027.";
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, stays } });
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.getByText(line)).toBeTruthy();
    // the step opens at its first words
    expect(document.activeElement).toBe(screen.getByText("We're sad to see you go"));
    expect(screen.queryByText(/score guarantee needs/)).toBeNull();
    fireEvent.click(screen.getByText("It costs too much"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    await screen.findByText("Plan ends");
    expect(screen.getByText(line)).toBeTruthy();
    cleanup();
    m.details.mockResolvedValue({ ok: true, view: VIEW });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.getByText(/score guarantee needs 90 days of Pro in a row/)).toBeTruthy();
  });

  it("asks for a reason, then cancels once, and Keep my plan takes it back", async () => {
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn });
    m.keep.mockResolvedValue({ ok: true, renewsOn: VIEW.renewsOn });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(screen.getByText("Pick a reason first.")).toBeTruthy();
    // the bright button is the one that keeps the plan
    const bright = (name: string) =>
      screen.getByRole("button", { name }).classList.contains(kit.go);
    expect([bright("Keep my plan"), bright("Cancel my plan")]).toEqual([true, false]);
    expect(m.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("My SAT is done"));
    const go = screen.getByRole("button", { name: "Cancel my plan" });
    fireEvent.click(go);
    fireEvent.click(go);
    expect(await screen.findByText("Done. Your plan ends on January 4, 2027.")).toBeTruthy();
    expect(m.cancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    expect(await screen.findByText("Kept. Your next payment is on January 4, 2027.")).toBeTruthy();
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

  it.each([
    ["when the slide never starts", false],
    ["with reduced motion", true],
  ])("shows the cancel step and the page after it %s", async (_name, still) => {
    motionState.still = still;
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(hidden("We're sad to see you go")).toBe(false);
    fireEvent.click(screen.getByText("My SAT is done"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(await screen.findByText("Done. Your plan ends on January 4, 2027.")).toBeTruthy();
    expect(hidden("Done. Your plan ends on January 4, 2027.")).toBe(false);
    expect(hidden("Visa ending in 4242")).toBe(false);
  });

  it("offers Add when Stripe shows no card", async () => {
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, card: null } });
    show();
    expect(await screen.findByText("No card on file")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add" })).toBeTruthy();
  });

  it("on a plan whose last payment failed, says what Save pays and never 'won't be charged again'", async () => {
    m.details.mockResolvedValue({
      ok: true,
      view: { ...VIEW, status: "past_due", dueCents: 19900, dueInvoice: "in_open" },
    });
    show();
    // what is owed now, and not a next payment that only comes once this one is paid
    expect(await screen.findByText("Payment due")).toBeTruthy();
    expect(screen.getByText("$199")).toBeTruthy();
    expect(screen.queryByText("Next payment")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Change" }));
    expect(await screen.findByRole("button", { name: "Save and pay $199 now" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Never mind" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByText(
        /paused, because your last payment of \$199 didn't go through. It is still owed/
      )
    ).toBeTruthy();
    expect(screen.queryByText(/you won't be charged again/)).toBeNull();
  });

  it("a plan a parent pays for: the plan and its dates, one line, and nothing of theirs", async () => {
    m.details.mockResolvedValue({
      ok: true,
      view: { ...VIEW, price: null, card: null, payer: false },
    });
    show();
    expect(await screen.findByText("January 4, 2027")).toBeTruthy();
    expect(screen.getByText("Your parent pays for this plan. Ask them to change it.")).toBeTruthy();
    for (const gone of ["Card", "Receipts", "Cancel plan"])
      expect(screen.queryByText(gone)).toBeNull();
    expect(screen.queryByText(/\$/)).toBeNull();
  });

  it("a plan a Cohort seat ends: the next payment, the day it ends and why, and no Keep", async () => {
    const cohortEndsOn = "2027-02-15T12:00:00Z";
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, cohortEndsOn } });
    show();
    expect(await screen.findByText("January 4, 2027")).toBeTruthy();
    expect(screen.getByText("February 15, 2027")).toBeTruthy();
    expect(screen.getByText(/Your Cohort opens that day.*covers only the days left/)).toBeTruthy();
    cleanup();
    // its last period: no payment is left
    m.details.mockResolvedValue({
      ok: true,
      view: { ...VIEW, renewsOn: null, endsOn: cohortEndsOn, cohortEndsOn },
    });
    show();
    expect(await screen.findByText("February 15, 2027")).toBeTruthy();
    expect(screen.queryByText("Next payment")).toBeNull();
    expect(screen.queryByText("Keep my plan")).toBeNull();
    expect(screen.queryByText(/covers only/)).toBeNull();
  });

  it("in the parent portal, names the child in every action", async () => {
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn });
    m.keep.mockResolvedValue({ ok: true, renewsOn: VIEW.renewsOn });
    const child = "6f1c1f0e-8f9a-4c7e-9a51-0d2b2f9b8d11";
    render(<OwnBilling child={child} real dark={false} fallback={<p>Plan card</p>} />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByText("My SAT is done"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    await screen.findByText("Done. Your plan ends on January 4, 2027.");
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    await screen.findByText("Kept. Your next payment is on January 4, 2027.");
    expect(m.details).toHaveBeenCalledWith({ child });
    expect(m.cancel).toHaveBeenCalledWith({ reason: "test_done", child });
    expect(m.keep).toHaveBeenCalledWith({ child });
  });

  it("a parent who does not pay is told who can change it", async () => {
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, payer: false } });
    render(
      <OwnBilling
        child="6f1c1f0e-8f9a-4c7e-9a51-0d2b2f9b8d11"
        real
        dark={false}
        fallback={<p>Plan card</p>}
      />
    );
    expect(
      await screen.findByText("Only the person who pays for this plan can change it.")
    ).toBeTruthy();
  });

  it("names no next payment on the 12-month plan, which does not renew", async () => {
    m.details.mockResolvedValue({
      ok: true,
      view: {
        ...{ ...VIEW, term: "year", price: "$399 for 12 months" },
        // set to end with its 12 months (billing/year-plan.ts)
        ...{ renewsOn: null, endsOn: VIEW.renewsOn, paidThrough: VIEW.renewsOn },
      },
    });
    show();
    expect(await screen.findByText("Paid through")).toBeTruthy();
    expect(screen.getByText("January 4, 2027")).toBeTruthy();
    expect(screen.queryByText("Next payment")).toBeNull();
    // that end is not a cancel: nothing to take back, and nothing left to cancel
    expect(screen.queryByText("Plan ends")).toBeNull();
    expect(screen.queryByText("Keep my plan")).toBeNull();
    expect(screen.queryByText("Cancel plan")).toBeNull();
  });

  it("the 12-month payment arrives while the family cancels: nothing is owed any more", async () => {
    m.details.mockResolvedValue({
      ok: true,
      view: {
        ...{ ...VIEW, term: "year", price: "$399 for 12 months", status: "past_due" },
        ...{ renewsOn: null, endsOn: "2028-01-04T12:00:00Z" },
        ...{ dueCents: 39900, dueInvoice: "in_open" },
      },
    });
    m.cancel.mockResolvedValue({ ok: true, endsOn: "2028-01-04T12:00:00Z" });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByText("It costs too much"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(await screen.findByText("Done. Your plan ends on January 4, 2028.")).toBeTruthy();
    expect(screen.getByText("Paid through")).toBeTruthy();
    expect(screen.queryByText("Payment due")).toBeNull();
    expect(screen.queryByText(/last payment didn't go through/)).toBeNull();
  });

  it("says what is owed when the 12-month payment failed, never paid through, and can be stopped at once", async () => {
    m.details.mockResolvedValue({
      ok: true,
      view: {
        ...{ ...VIEW, term: "year", price: "$399 for 12 months", status: "past_due" },
        ...{ renewsOn: null, endsOn: "2028-01-04T12:00:00Z" },
        ...{ dueCents: 39900, dueInvoice: "in_open" },
      },
    });
    m.cancel.mockResolvedValue({ ok: true, endsOn: VIEW.renewsOn, ended: true });
    show();
    expect(await screen.findByText("Payment due")).toBeTruthy();
    expect(screen.getByText("$399")).toBeTruthy();
    for (const gone of ["Paid through", "Plan ends", "Keep my plan", "January 4, 2028"])
      expect(screen.queryByText(gone)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByText("Your plan ends now, and we won't try your last payment again.")
    ).toBeTruthy();
    fireEvent.click(screen.getByText("It costs too much"));
    fireEvent.click(screen.getByRole("button", { name: "Cancel my plan" }));
    expect(await screen.findByText("Done. Your plan has ended.")).toBeTruthy();
    for (const gone of ["Payment due", "Keep my plan", "Cancel plan"])
      expect(screen.queryByText(gone)).toBeNull();
  });

  it("offers no change of plan: Pro is the one plan, and its term is chosen at purchase", async () => {
    show();
    await screen.findByText("January 4, 2027");
    expect(screen.queryByText("Change plan")).toBeNull();
    expect(screen.queryByText(/Practice/)).toBeNull();
  });

  it("says the day the payment page says, in the reader's own zone", async () => {
    // January 3 in Austin, January 4 in London: the two pages named two days for one payment (2027-01-02)
    const at = "2027-01-04T02:30:00Z";
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, renewsOn: at } });
    show();
    expect(await screen.findByText(`${sayDays(dayMark(new Date(at)))}, 2027`)).toBeTruthy();
  });

  it("in the free days: says nothing is paid yet, and a new length is the plan's at once", async () => {
    m.details.mockResolvedValue({ ok: true, view: { ...VIEW, status: "trialing" } });
    show();
    expect(await screen.findByText("First payment")).toBeTruthy();
    expect(screen.getByText(WORDS.freeDays)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: WORDS.lengthChange }));
    const month = planPrice("pro", "month")!;
    fireEvent.click(screen.getByRole("radio", { name: month }));
    fireEvent.click(screen.getByRole("button", { name: WORDS.lengthSave }));
    expect(await screen.findByText(WORDS.doneLengthFree("January 4, 2027"))).toBeTruthy();
    expect(screen.queryByText(/Changes to/)).toBeNull();
    expect(screen.getByText(month)).toBeTruthy();
  });
});

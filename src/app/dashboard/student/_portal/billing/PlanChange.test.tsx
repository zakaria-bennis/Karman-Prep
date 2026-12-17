// @vitest-environment jsdom
// Changing a renewing plan on Karman's own billing page (billing test, 2026-12-17): Upgrade shows
// what Stripe charges today and Pro's price after, then one button that waits for its answer; every
// answer has its own words. Pro switches to Practice from the next payment, and undoes.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChangeState, UpgradeQuote } from "@/lib/portal/plan-change-model";

vi.mock("server-only", () => ({}));
const pc = vi.hoisted(() => ({
  state: vi.fn(),
  quote: vi.fn(),
  upgrade: vi.fn(),
  check: vi.fn(),
  down: vi.fn(),
  keepPro: vi.fn(),
}));
vi.mock("@/lib/portal/plan-change-actions", () => ({
  actionChangeState: pc.state,
  actionUpgradeQuote: pc.quote,
  actionUpgrade: pc.upgrade,
  actionUpgradeCheck: pc.check,
  actionSwitchDown: pc.down,
  actionKeepPro: pc.keepPro,
}));

const { PlanChange } = await import("./PlanChange");

const PRACTICE: ChangeState = {
  planId: "practice",
  term: "month",
  blocked: null,
  switchOn: null,
  approveUrl: null,
  waiting: false,
  upgradeBlocked: null,
};
const QUOTE: UpgradeQuote = {
  todayCents: 1548,
  priceCents: 6900,
  term: "month",
  nextOn: "2027-01-04T00:00:00.000Z",
  at: 1_797_000_000,
};
const onChanged = vi.fn();
const show = (planId: "practice" | "pro" = "practice", want?: "pro") =>
  render(
    <PlanChange
      real
      planId={planId}
      term="month"
      renewsOn="2027-01-04T00:00:00.000Z"
      want={want}
      onChanged={onChanged}
    />
  );

beforeEach(() => {
  pc.state.mockResolvedValue({ ok: true, state: PRACTICE });
  pc.quote.mockResolvedValue({ ok: true, quote: QUOTE });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Practice to Pro", () => {
  const openStep = async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade" }));
    return screen.findByRole("button", { name: "Pay $15.48 and upgrade" });
  };

  it("shows today's amount from Stripe, then Pro's price and its day", async () => {
    await openStep();
    expect(screen.getByText("$15.48")).toBeTruthy();
    expect(screen.getByText("$69 a month from January 4, 2027")).toBeTruthy();
  });

  it("pays once on a double press, and says Pro is on only once paid", async () => {
    let answer: (v: unknown) => void = () => {};
    pc.upgrade.mockReturnValue(new Promise((done) => (answer = done)));
    const pay = await openStep();
    fireEvent.click(pay);
    fireEvent.click(pay);
    expect(pc.upgrade).toHaveBeenCalledTimes(1);
    expect(pc.upgrade).toHaveBeenCalledWith({ at: QUOTE.at, todayCents: 1548 });
    expect(screen.queryByText("Done. You're on Pro now.")).toBeNull();
    answer({ ok: true, result: "paid", approveUrl: null, quote: null });
    expect(await screen.findByText("Done. You're on Pro now.")).toBeTruthy();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("a decline says nothing was charged and the plan is still Practice", async () => {
    pc.upgrade.mockResolvedValue({ ok: true, result: "declined", approveUrl: null, quote: null });
    fireEvent.click(await openStep());
    expect(
      await screen.findByText(
        "Your bank declined the $15.48 payment. Nothing was charged, and you're still on Practice."
      )
    ).toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("the bank's approval: a link to Stripe's page, then a check that opens Pro once paid", async () => {
    pc.upgrade.mockResolvedValue({
      ok: true,
      result: "confirm",
      approveUrl: "https://invoice.stripe.test/i",
      quote: null,
    });
    fireEvent.click(await openStep());
    expect(await screen.findByRole("link", { name: "Approve it" })).toHaveProperty(
      "href",
      "https://invoice.stripe.test/i"
    );
    pc.check.mockResolvedValueOnce({ ok: true, result: "confirm", approveUrl: "x", quote: null });
    fireEvent.click(screen.getByRole("button", { name: "I've approved it" }));
    expect(
      await screen.findByText(
        "It isn't approved yet. Approve it on the payment page, then check again."
      )
    ).toBeTruthy();
    pc.check.mockResolvedValueOnce({ ok: true, result: "paid", approveUrl: null, quote: null });
    fireEvent.click(screen.getByRole("button", { name: "I've approved it" }));
    expect(await screen.findByText("Done. You're on Pro now.")).toBeTruthy();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("a price that moved is shown again before anything is paid", async () => {
    pc.upgrade.mockResolvedValue({
      ok: true,
      result: "changed",
      approveUrl: null,
      quote: { ...QUOTE, todayCents: 1490 },
    });
    fireEvent.click(await openStep());
    expect(await screen.findByRole("button", { name: "Pay $14.90 and upgrade" })).toBeTruthy();
    expect(screen.getByText("The amount changed to $14.90. Check it, then pay.")).toBeTruthy();
  });

  it("a plan set to end is told to keep it first", async () => {
    pc.quote.mockResolvedValue({
      ok: false,
      error: "Your plan is set to end. Keep it first, then upgrade.",
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade" }));
    expect(
      await screen.findByText("Your plan is set to end. Keep it first, then upgrade.")
    ).toBeTruthy();
  });

  it("a payment still being processed is waiting: no void, no second upgrade", async () => {
    pc.upgrade.mockResolvedValue({ ok: true, result: "waiting", approveUrl: null, quote: null });
    fireEvent.click(await openStep());
    expect(
      (
        await screen.findAllByText(
          "Your upgrade's payment is being processed. Pro opens once it clears."
        )
      ).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Upgrade" })).toBeNull();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("a plan paid from a bank account is asked for a card first, in one sentence", async () => {
    pc.state.mockResolvedValue({ ok: true, state: { ...PRACTICE, upgradeBlocked: "bank" } });
    show("practice", "pro");
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade" }));
    expect(
      screen.getByText(
        "Your plan is paid from a bank account, which takes days to clear. Change it to a card under Card, then upgrade."
      )
    ).toBeTruthy();
    expect(pc.quote).not.toHaveBeenCalled();
  });

  it("Pro picked on the pricing page opens the step by itself", async () => {
    show("practice", "pro");
    expect(await screen.findByRole("button", { name: "Pay $15.48 and upgrade" })).toBeTruthy();
    expect(pc.quote).toHaveBeenCalledTimes(1);
  });
});

describe("Pro to Practice", () => {
  beforeEach(() => {
    pc.state.mockResolvedValue({ ok: true, state: { ...PRACTICE, planId: "pro" } });
  });

  it("says nothing is charged now, switches from the next payment, and undoes", async () => {
    pc.down.mockResolvedValue({ ok: true, on: "2027-01-04T00:00:00.000Z" });
    pc.keepPro.mockResolvedValue({ ok: true });
    show("pro");
    fireEvent.click(await screen.findByRole("button", { name: "Switch" }));
    expect(
      screen.getByText(
        "Your plan changes to Practice on January 4, 2027, at $39 a month. Nothing is charged or refunded now, and Pro stays on until then."
      )
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Switch to Practice" }));
    expect(
      await screen.findByText("Done. Your plan changes to Practice on January 4, 2027.")
    ).toBeTruthy();
    expect(screen.getByText("Changes to Practice")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Keep Pro" }));
    expect(await screen.findByText("Kept. Your plan stays Pro.")).toBeTruthy();
    expect(pc.down).toHaveBeenCalledTimes(1);
    expect(pc.keepPro).toHaveBeenCalledTimes(1);
  });
});

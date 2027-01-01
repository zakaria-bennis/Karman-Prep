// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { actionPlanState } from "@/lib/portal/settings-plan-actions";
import { PANES } from "./SettingsPanes";
import { PlanPane } from "./SettingsPlan";

// the Guarantee advertisement names the plans in the website's lettering; no font files in a test
vi.mock("@/components/plans/plan-fonts", () => ({ fraunces: { variable: "" } }));
vi.mock("server-only", () => ({}));
// the Stripe client needs its secret key the moment it is imported (through the server actions)
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {}, CARD_METHODS: [], PAY_WAYS: [] }));
const q = vi.hoisted(() => ({ search: "", real: null as unknown }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(q.search) }));
vi.mock("./portalData", () => ({ usePortalData: () => q.real }));
vi.mock("@/lib/portal/settings-plan-actions", () => ({ actionPlanState: vi.fn() }));
// a renewing plan's own billing page (billing/OwnBilling.tsx) finds none here: the Plan card shows
vi.mock("@/lib/portal/billing-actions", () => ({
  actionBillingDetails: vi.fn(async () => ({ ok: true, view: null })),
  actionCancelPlan: vi.fn(),
  actionKeepPlan: vi.fn(),
  actionCardSetup: vi.fn(),
  actionCardSaved: vi.fn(),
}));
vi.mock("./billing/SeatPayments", () => ({ SeatPayments: () => null }));
vi.mock("./SettingsTester", () => ({ TesterSwitch: () => null }));
vi.mock("./SettingsTestAccounts", () => ({ TestAccounts: () => null }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn() }));

afterEach(() => {
  cleanup();
  q.search = "";
  q.real = null;
});

const pane = (plan: "practice" | "cohort" | "private") =>
  render(<PlanPane plan={plan} dark onDark={() => {}} onGo={() => {}} />);

describe("Settings without a Help and support folder (founder, 2026-12-05)", () => {
  it("has no help folder", () => {
    expect(Object.keys(PANES)).not.toContain("help");
  });

  // the design page's three menus; the rows sit outside every plan's own condition, so a signed-in
  // student on any plan (Free and Pro included) gets them too
  it.each(["practice", "cohort", "private"] as const)(
    "ends Plan and billing with the support rows and Delete my account on %s",
    (plan) => {
      pane(plan);
      expect(screen.getByRole("link", { name: "Report a problem" })).toHaveAttribute(
        "href",
        expect.stringMatching(/^mailto:/)
      );
      expect(screen.getByRole("link", { name: "Contact support" })).toHaveAttribute(
        "href",
        expect.stringMatching(/^mailto:/)
      );
      expect(screen.getByRole("button", { name: "Delete my account" })).toBeInTheDocument();
    }
  );
});

describe("a Cohort seat that can no longer be bought (founder, 2026-12-08, W2)", () => {
  const SENTENCE =
    "This cohort has ended, so this seat can no longer be purchased. Book a call and we'll find your next one.";
  /** A signed-in student refused a seat: the plan they really hold (the seat was never bought). */
  const holding = (planId: "free" | "practice" | "pro", hoursOffered = false) => {
    q.real = { planId, schedule: null };
    vi.mocked(actionPlanState).mockResolvedValue({
      ok: true,
      planId,
      source: planId === "free" ? null : "subscription",
      endsAt: planId === "free" ? null : "2027-01-08T12:00:00Z",
      status: planId === "free" ? null : "active",
      hasBilling: planId !== "free",
      renewing: planId !== "free",
      testing: false,
      hoursOffered,
      hoursNotice: null,
      receipts: [],
    } as never);
  };

  it.each(["free", "practice", "pro"] as const)(
    "on %s: his sentence first, then the call on the Plan card",
    async (planId) => {
      holding(planId);
      q.search = "said=cohort-ended";
      pane("practice");
      const card =
        (await screen.findByText("Talk to us first")).closest("section") ?? document.body;
      expect(within(card).getByRole("link", { name: "Book a call" })).toHaveAttribute(
        "href",
        "/call"
      );
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(SENTENCE);
      // the sentence comes before the card that holds the call
      expect(alert.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getAllByText(SENTENCE)).toHaveLength(1);
    }
  );

  it("with Private hours offered too: one call, the Plan card's, about the next cohort", async () => {
    holding("pro", true);
    q.search = "said=cohort-ended";
    pane("practice");
    await screen.findAllByRole("link", { name: "Buy" });
    const calls = screen.getAllByRole("link", { name: "Book a call" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toHaveAttribute("href", "/call");
    cleanup();
    // without the sentence, the hours keep their own call
    q.search = "";
    pane("practice");
    await screen.findAllByRole("link", { name: "Buy" });
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute(
      "href",
      "/call?plan=private-10"
    );
  });

  it("a class that does not run: its sentence once, with the way to the next class", async () => {
    holding("free");
    q.search = "said=cohort-not-running";
    pane("practice");
    expect(await screen.findByRole("link", { name: "Reserve a seat" })).toHaveAttribute(
      "href",
      "/reserve"
    );
    expect(screen.getAllByText(/This class isn't running/)).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
  });

  it.each([
    ["cohort-not-running", "Reserve a seat"],
    ["cohort-ended", "Book a call"],
  ])(
    "%s, on a Pro plan that renews: the way on stays once its billing is read",
    async (said, way) => {
      holding("pro");
      const { actionBillingDetails } = await import("@/lib/portal/billing-actions");
      vi.mocked(actionBillingDetails).mockResolvedValueOnce({
        ok: true,
        view: {
          planId: "pro",
          term: "quarter",
          price: "$199 every 3 months",
          status: "active",
          renewsOn: "2027-01-08T12:00:00Z",
          endsOn: null,
          paidThrough: null,
          card: null,
          receipts: [],
          trouble: false,
          dueCents: null,
          dueInvoice: null,
          payer: true,
        },
      });
      q.search = `said=${said}`;
      pane("practice");
      await screen.findByText("Next payment");
      expect(screen.getAllByRole("link", { name: way })).toHaveLength(1);
    }
  );

  it("on the design page too", () => {
    q.search = "said=cohort-ended";
    pane("cohort");
    expect(screen.getByRole("alert")).toHaveTextContent(SENTENCE);
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute("href", "/call");
  });

  it("shows the call only with the sentence; other notices stay below the card", async () => {
    holding("pro");
    pane("practice");
    await screen.findByText("Paid through January 8, 2027");
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
    cleanup();
    q.search = "said=sat-date"; // another refusal: its own words, in its own place, no call
    pane("practice");
    await screen.findByText("Paid through January 8, 2027");
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
    const card = screen.getByText("Plan").closest("section") ?? document.body;
    expect(
      card.compareDocumentPosition(screen.getByRole("alert")) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });
});

describe("upgrading from Settings (founder, 2026-12-20: Pro is the one plan sold)", () => {
  const holding = (planId: "free" | "practice", source: string | null) => {
    q.real = { planId, schedule: null };
    vi.mocked(actionPlanState).mockResolvedValue({
      ok: true,
      planId,
      source,
      endsAt: null,
      status: null,
      hasBilling: false,
      renewing: false,
      testing: false,
      hoursOffered: false,
      hoursNotice: null,
      receipts: [],
    } as never);
  };

  it.each([
    ["free", null],
    ["practice", "school"],
  ] as const)("offers %s Pro on three terms, with 3 months chosen", async (planId, source) => {
    holding(planId, source);
    pane("practice");
    const terms = within(await screen.findByRole("radiogroup", { name: "How to pay" }));
    expect(terms.getAllByRole("radio").map((r) => r.textContent)).toEqual([
      "Monthly",
      "3 months",
      "12 months",
    ]);
    expect(terms.getByRole("radio", { name: "3 months" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText(`$${PRO_PLAN.threeMonths} every 3 months`)).toBeInTheDocument();
    fireEvent.click(terms.getByRole("radio", { name: "12 months" }));
    expect(screen.getByText(`$${PRO_PLAN.year} for 12 months`)).toBeInTheDocument();
    fireEvent.click(terms.getByRole("radio", { name: "Monthly" }));
    expect(screen.getByText(`$${PRO_PLAN.monthly} a month`)).toBeInTheDocument();
    // one plan to buy, and it is Pro
    expect(screen.getAllByRole("button", { name: "Upgrade" })).toHaveLength(1);
  });
});

describe("a checkout that broke on the way to payment (website sweep, 2026-12-09)", () => {
  it("says the portal's billing line, keeps the plan picked, and leaves the address clean", async () => {
    q.real = { planId: "free", schedule: null };
    vi.mocked(actionPlanState).mockResolvedValue({
      ok: true,
      planId: "free",
      source: null,
      endsAt: null,
      status: null,
      hasBilling: false,
      renewing: false,
      testing: false,
      hoursOffered: false,
      hoursNotice: null,
      receipts: [],
    } as never);
    q.search = "page=account&folder=plan&plan=pro&term=quarter&said=checkout-failed";
    window.history.replaceState(null, "", `/dashboard/student?${q.search}`);
    pane("practice");
    expect(await screen.findByRole("alert")).toHaveTextContent(/^Billing didn't open\. Email /);
    const left = new URL(window.location.href).searchParams;
    expect(left.has("said")).toBe(false);
    expect(left.get("plan")).toBe("pro");
    expect(left.get("term")).toBe("quarter");
  });

  it("says nothing for an unknown code", () => {
    q.search = "said=stripe-says-hello";
    pane("practice");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

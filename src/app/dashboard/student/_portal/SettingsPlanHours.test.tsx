// @vitest-environment jsdom
// Private hours on a real student's Plan screen: offered only while the SAT date on the profile is
// still ahead (founder, 2026-12-08). Once it has passed, the offer is gone and checkout's own words
// say why, so the screen never offers what checkout would refuse.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const plan = vi.hoisted(() => ({ actionPlanState: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {}, CARD_METHODS: [], PAY_WAYS: [] }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
const me = vi.hoisted(() => ({ inSchool: false, proFromTutor: false }));
vi.mock("./portalData", () => ({ usePortalData: () => ({ real: true, ...me }) }));
vi.mock("@/lib/portal/settings-plan-actions", () => plan);
vi.mock("./billing/SeatPayments", () => ({ SeatPayments: () => null }));
vi.mock("./SettingsTester", () => ({ TesterSwitch: () => null }));
vi.mock("./SettingsTestAccounts", () => ({ TestAccounts: () => null }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn() }));

import { PlanPane } from "./SettingsPlan";

afterEach(cleanup);

const state = (over: Record<string, unknown>) => ({
  ok: true,
  planId: "free",
  source: null,
  endsAt: null,
  status: null,
  hasBilling: false,
  renewing: false,
  testing: false,
  receipts: [],
  ...over,
});
const pane = () => render(<PlanPane plan="practice" dark onDark={() => {}} onGo={() => {}} />);
const PASSED =
  "Packages are sold for an SAT that's still ahead, and the SAT date on the profile has passed. Set the next SAT date in My SAT first.";

describe("Private hours on the Plan screen", () => {
  it("offers the packages while the SAT date is ahead", async () => {
    plan.actionPlanState.mockResolvedValue(state({ hoursOffered: true, hoursNotice: null }));
    pane();
    expect(await screen.findByText("Private hours")).toBeInTheDocument();
    expect(screen.queryByText(PASSED)).not.toBeInTheDocument();
  });

  it("once it has passed: no packages, and checkout's words for a student who bought hours", async () => {
    plan.actionPlanState.mockResolvedValue(
      state({
        hoursOffered: false,
        hoursNotice: "sat-date",
        receipts: [{ id: "r1", at: "2026-11-01T00:00:00Z", cents: 100, label: "10 hours" }],
      })
    );
    pane();
    expect(await screen.findByText(PASSED)).toBeInTheDocument();
    expect(screen.queryByText("Private hours")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Buy" })).not.toBeInTheDocument();
  });

  it("a Pro student who never bought hours is not told about them", async () => {
    plan.actionPlanState.mockResolvedValue(
      state({ planId: "pro", hoursOffered: false, hoursNotice: "sat-date" })
    );
    pane();
    await screen.findByText("Delete my account");
    expect(screen.queryByText(PASSED)).not.toBeInTheDocument();
  });

  it("in a school's class: packages for a Private student, none for the others", async () => {
    me.inSchool = true;
    plan.actionPlanState.mockResolvedValue(state({ planId: "private-10", hoursOffered: true }));
    pane();
    expect(await screen.findByText("Private hours")).toBeInTheDocument();
    cleanup();
    plan.actionPlanState.mockResolvedValue(state({ hoursOffered: true }));
    pane();
    await screen.findByText("Delete my account");
    expect(screen.queryByText("Private hours")).not.toBeInTheDocument();
    me.inSchool = false;
  });

  it("on an outside tutor's code: no Upgrade, no packages, no plans to compare and no bill", async () => {
    me.proFromTutor = true;
    plan.actionPlanState.mockResolvedValue(
      state({ planId: "practice", source: "tutor-affiliate", hoursOffered: true })
    );
    pane();
    expect(await screen.findByText("Provided by your tutor")).toBeInTheDocument();
    for (const sold of ["Upgrade", "Private hours", "Every plan", "Billing"])
      expect(screen.queryByText(sold)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\$/);
    me.proFromTutor = false;
  });

  it("on the Cohort: no packages and no date notice", async () => {
    plan.actionPlanState.mockResolvedValue(state({ hoursOffered: false, hoursNotice: null }));
    pane();
    await screen.findByText("Delete my account");
    expect(screen.queryByText("Private hours")).not.toBeInTheDocument();
    expect(screen.queryByText(PASSED)).not.toBeInTheDocument();
  });
});

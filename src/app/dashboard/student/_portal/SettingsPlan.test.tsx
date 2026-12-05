// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PANES } from "./SettingsPanes";
import { PlanPane } from "./SettingsPlan";

vi.mock("server-only", () => ({}));
// the Stripe client needs its secret key the moment it is imported (through the server actions)
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {}, CARD_METHODS: [], PAY_WAYS: [] }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("./portalData", () => ({ usePortalData: () => null }));
vi.mock("@/lib/portal/settings-plan-actions", () => ({ actionPlanState: vi.fn() }));
vi.mock("./SettingsTester", () => ({ TesterSwitch: () => null }));
vi.mock("./SettingsTestAccounts", () => ({ TestAccounts: () => null }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn() }));

afterEach(cleanup);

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

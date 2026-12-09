// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PANES } from "./SettingsPanes";
import { PlanPane } from "./SettingsPlan";

vi.mock("server-only", () => ({}));
// the Stripe client needs its secret key the moment it is imported (through the server actions)
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {}, CARD_METHODS: [], PAY_WAYS: [] }));
const q = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(q.search) }));
vi.mock("./portalData", () => ({ usePortalData: () => null }));
vi.mock("@/lib/portal/settings-plan-actions", () => ({ actionPlanState: vi.fn() }));
vi.mock("./SettingsTester", () => ({ TesterSwitch: () => null }));
vi.mock("./SettingsTestAccounts", () => ({ TestAccounts: () => null }));
vi.mock("@/lib/analytics/speed", () => ({ speedStart: vi.fn() }));

afterEach(() => {
  cleanup();
  q.search = "";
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

  it("says his sentence, with the call one tap away", () => {
    q.search = "said=cohort-ended";
    pane("cohort");
    expect(screen.getByRole("alert")).toHaveTextContent(SENTENCE);
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute("href", "/call");
  });

  it("shows the link only with the sentence", () => {
    pane("cohort");
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
    cleanup();
    q.search = "said=sat-date"; // another refusal: its own words, no call link
    pane("cohort");
    expect(screen.queryByRole("link", { name: "Book a call" })).toBeNull();
  });
});

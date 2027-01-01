// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/pay-link-action", () => ({ payLinkAction: vi.fn() }));
vi.mock("@/components/plans/plan-fonts", () => ({
  fraunces: { variable: "" },
  youngSerif: { variable: "" },
}));
vi.mock("@/components/site/hanken-font", () => ({ hanken: { variable: "" } }));
import TrialOffer from "./TrialOffer";
import { TRIAL_WORDS } from "./words";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(cleanup);

it("offers the free trial, and the plans with a tutor", () => {
  render(<TrialOffer open onClose={() => {}} />);
  expect(screen.getByText(TRIAL_WORDS.go)).toBeInTheDocument();
  expect(screen.getByText(TRIAL_WORDS.more)).toBeInTheDocument();
});

it("names the price today, and no trial, to a student who has had a plan before", () => {
  render(<TrialOffer open hadPlan onClose={() => {}} />);
  expect(screen.getByText("Start Pro")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).not.toHaveTextContent(/free trial|\$0 today/i);
});

it("says when a waiting Cohort seat opens, and does not sell another", () => {
  render(<TrialOffer open cohortOpens={{ at: null }} onClose={() => {}} />);
  expect(screen.getByText(/^Your Cohort opens two weeks before/)).toBeInTheDocument();
  expect(screen.queryByText(TRIAL_WORDS.more)).toBeNull();
  // and, before they press, that this plan ends that day, without a guarantee it cannot reach (2027-01-01)
  expect(screen.getByText(/This plan ends that day/)).toBeInTheDocument();
  expect(screen.getByText(/^\$0 today\. Then up to \$/)).toBeInTheDocument();
  expect(document.querySelector(".pz-promise")).toBeNull();
});

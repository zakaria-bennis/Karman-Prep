// @vitest-environment jsdom
// What the parent reads before paying: what the student has already, and a guarantee only where it can be met.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
vi.mock("./actions", () => ({ startPayAction: vi.fn() }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import PayOffer, { type OfferProps } from "./PayOffer";

afterEach(cleanup);

const length = (term: "quarter" | "year", label: string) => ({
  ...{ term, label, price: "$66", unit: "a month", more: "", due: 199 },
});
const show = (over: Partial<OfferProps>) =>
  render(
    <PayOffer
      {...({
        token: "t",
        name: "Milo",
        plan: "Pro",
        includes: [],
        guarantee: { line: "Up to +100 points", remedy: "or a month free", href: "/refunds" },
        terms: [length("quarter", "3 months"), length("year", "12 months")],
        connected: false,
        trialDays: 3,
        now: "2027-01-01T12:00:00Z",
        legal: [],
        ...over,
      } as unknown as OfferProps)}
    />
  );

it("says that the student already has Pro from a tutor or a school", () => {
  show({ given: "Milo already has Pro from their tutor or school." });
  expect(screen.getByText(/already has Pro/)).toBeTruthy();
});

it("shows no guarantee on a plan a waiting seat ends before its days are done; the 12 months run on", () => {
  show({ seat: { renews: "Pro ends when the Cohort opens.", year: "The 12 months go on." } });
  expect(screen.queryByText("Up to +100 points")).toBeNull();
  fireEvent.click(screen.getByLabelText("12 months"));
  expect(screen.getByText("Up to +100 points")).toBeTruthy();
});

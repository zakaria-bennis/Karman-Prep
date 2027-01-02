// @vitest-environment jsdom
// What the parent reads before paying: what the student has already, and a guarantee only where it can be met.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/font/local", () => ({ default: () => ({ className: "", variable: "" }) }));
const start = vi.hoisted(() =>
  vi.fn(async (_was: unknown, _form: FormData) => ({ say: "Try again" }))
);
vi.mock("./actions", () => ({ startPayAction: start }));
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

it("keeps the length that was picked after an answer that said no", async () => {
  show({});
  fireEvent.click(screen.getByLabelText("12 months"));
  for (const press of [1, 2]) {
    fireEvent.click(screen.getByRole("button", { name: /free trial/ }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(press));
    expect(await screen.findByText("Try again")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /free trial/ })).toHaveProperty("disabled", false)
    );
    expect(start.mock.calls[press - 1][1].get("term")).toBe("year");
    expect((screen.getByLabelText("12 months") as HTMLInputElement).checked).toBe(true);
  }
});

it("keeps the length in the address, which Back from the payment page opens again", () => {
  window.history.replaceState(null, "", "/join/pay/t?term=quarter");
  show({});
  fireEvent.click(screen.getByLabelText("12 months"));
  expect(window.location.search).toBe("?term=year");
});

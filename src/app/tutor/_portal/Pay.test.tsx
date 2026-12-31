// @vitest-environment jsdom
// Pay says why a payout was refused (the server answers with a code, which a production build keeps;
// a thrown message it hides), and says when a payout arrives as a sentence.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls = vi.hoisted(() => ({ payOut: vi.fn(), bank: true }));
const row = (id: string, step: string) => ({
  id,
  bookingId: step === "status" ? id : null,
  who: "Ana Reyes",
  start: "2026-12-15T20:00:00Z",
  hours: 2,
  amount: 70,
  step,
});
vi.mock("./payout-actions", () => ({ actionPayOut: calls.payOut }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    readOnly: false,
    setup: { calendar: true, payouts: calls.bank },
    pay: { rate: 35, rows: [row("s1", "ready"), row("b1", "status")] },
  }),
}));

import Pay from "./Pay";

const go = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  calls.bank = true;
});
afterEach(cleanup);

describe("Pay out", () => {
  it("tells a tutor with no bank why the payout was refused", async () => {
    calls.payOut.mockResolvedValue({ ok: false, code: "not_onboarded" });
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Set up payouts in Account first.");
  });

  it("says when a payout arrives, as a sentence", async () => {
    calls.payOut.mockResolvedValue({
      ok: true,
      value: { net_amount: 70, arrival_estimate: "in 1 to 2 business days" },
    });
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "$70 is on its way. It arrives in 1 to 2 business days."
    );
  });

  it("says where the money is when Stripe couldn't send it on to the bank", async () => {
    calls.payOut.mockResolvedValue({ ok: false, code: "payout_failed" });
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The money is in your Stripe balance"
    );
  });

  it("never says the bank refused it when Stripe gave no clear answer", async () => {
    calls.payOut.mockResolvedValue({ ok: false, code: "payout_unclear" });
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Stripe didn't say whether the money left for your bank. Karman has been told and is checking."
    );
  });

  it("falls back to plain words when the call itself fails", async () => {
    calls.payOut.mockRejectedValue(new Error("network"));
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The payout didn't go through. Try again later."
    );
  });
});

describe("Each session", () => {
  it("opens the status that makes its pay, and says the rest is ready", () => {
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: /Ana Reyes.*Send status/ }));
    expect(go).toHaveBeenCalledWith({ page: "chat", view: "statuses", status: "b1" });
    // the owed one is not in what can be paid out
    expect(screen.getByRole("region", { name: "Ready" })).toHaveTextContent("$70");
  });

  it("sends a tutor with no bank to set one up, instead of a payout that is refused", () => {
    calls.bank = false;
    render(<Pay onGo={go} />);
    expect(screen.queryByRole("button", { name: "Pay out" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Set up payouts" }));
    expect(go).toHaveBeenCalledWith({ page: "account" });
  });
});

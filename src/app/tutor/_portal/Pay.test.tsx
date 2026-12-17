// @vitest-environment jsdom
// Pay says why a payout was refused (the server answers with a code, which a production build keeps;
// a thrown message it hides), and says when a payout arrives as a sentence.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls = vi.hoisted(() => ({ payOut: vi.fn() }));
vi.mock("./payout-actions", () => ({ actionPayOut: calls.payOut }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    readOnly: false,
    pay: { months: [{ month: "2026-12", hours: 2, sessions: 2, amount: 70 }], ready: 70, rate: 35 },
  }),
}));

import Pay from "./Pay";

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("Pay out", () => {
  it("tells a tutor with no bank why the payout was refused", async () => {
    calls.payOut.mockResolvedValue({ ok: false, code: "not_onboarded" });
    render(<Pay />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Set up payouts in Account first.");
  });

  it("says when a payout arrives, as a sentence", async () => {
    calls.payOut.mockResolvedValue({
      ok: true,
      value: { net_amount: 70, arrival_estimate: "in 1 to 2 business days" },
    });
    render(<Pay />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "$70 is on its way. It arrives in 1 to 2 business days."
    );
  });

  it("falls back to plain words when the call itself fails", async () => {
    calls.payOut.mockRejectedValue(new Error("network"));
    render(<Pay />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "The payout didn't go through. Try again later."
    );
  });
});

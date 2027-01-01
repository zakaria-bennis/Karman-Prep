// @vitest-environment jsdom
// Pay says why a payout was refused (the server answers with a code, which a production build keeps;
// a thrown message it hides), and says when a payout arrives as a sentence.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const calls = vi.hoisted(() => ({ payOut: vi.fn(), bank: true, payouts: [] as unknown }));
const row = (id: string, step: string) => ({
  id,
  bookingId: step === "status" ? id : null,
  who: "Ana Reyes",
  start: "2026-12-15T20:00:00Z",
  hours: 2,
  amount: 70,
  step,
});
vi.mock("./workshop-actions", () => ({ actionWorkshopHeld: vi.fn() }));
vi.mock("./payout-actions", () => ({ actionPayOut: calls.payOut }));
vi.mock("./AttendSheet", () => ({
  AttendSheet: ({ of, onSaved }: { of: { id: string } | null; onSaved: () => void }) =>
    of ? <button onClick={onSaved}>sheet of {of.id}</button> : null,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({
    readOnly: false,
    setup: { calendar: true, payouts: calls.bank },
    pay: {
      rate: 35,
      rows: [
        row("s1", "ready"),
        row("b1", "status"),
        { ...row("k1", "none"), who: "March", why: "Take attendance to be paid", attend: true },
      ],
      payouts: calls.payouts,
    },
  }),
}));

import Pay from "./Pay";

const go = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  calls.bank = true;
});
afterEach(cleanup);

describe("the payouts already sent", () => {
  const paid = (id: string, at: string, amount: number, state = "paid") => ({
    id,
    at,
    amount,
    sessions: 3,
    state,
  });
  afterEach(() => void (calls.payouts = []));

  it("shows each with its day, sessions and amount, and the total of a year", () => {
    calls.payouts = [
      paid("p6", "2027-01-20T18:00:00Z", 90, "sending"),
      paid("p5", "2027-01-12T18:00:00Z", 210.5),
      paid("p4", "2026-12-20T18:00:00Z", 140, "failed"),
      paid("p3", "2026-12-12T18:00:00Z", 100),
      paid("p2", "2026-11-12T18:00:00Z", 50),
    ];
    render(<Pay onGo={go} />);
    const card = screen.getByRole("region", { name: "Payouts" });
    expect(card.textContent).toContain("3 sessions, on its way");
    expect(card.textContent).toContain("3 sessions, didn't go through");
    // the money that arrived, year by year
    expect(card.textContent).toContain("Paid in 2027$210.50");
    expect(card.textContent).toContain("Paid in 2026$150");
    expect(card.querySelectorAll("li")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Show all 5" }));
    expect(card.querySelectorAll("li")).toHaveLength(5);
  });

  it("says when one never reached the bank, and what to do", () => {
    calls.payouts = [paid("p1", "2027-01-20T18:00:00Z", 90, "stopped")];
    render(<Pay onGo={go} />);
    const card = screen.getByRole("region", { name: "Payouts" });
    expect(card.textContent).toContain("3 sessions, not in your bank");
    expect(card.textContent).toContain("then write to Karman support");
  });

  it("shows no list before the first one, and says when it can't be read", () => {
    const { unmount } = render(<Pay onGo={go} />);
    expect(screen.queryByRole("region", { name: "Payouts" })).toBeNull();
    unmount();
    calls.payouts = null;
    render(<Pay onGo={go} />);
    expect(screen.getByText(/couldn't be read/)).toBeTruthy();
  });
});

it("takes a class's attendance from its own row, also when the class is another tutor's now", () => {
  render(<Pay onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: /March.*Take attendance to be paid/ }));
  expect(screen.getByText("sheet of k1")).toBeInTheDocument();
});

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

  it("sends a tutor on a school's staff to Karman, and not to try again", async () => {
    calls.payOut.mockResolvedValue({ ok: false, code: "school_staff" });
    render(<Pay onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: "Pay out" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Ask Karman about this payout.");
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

it("says a class's attendance is saved as soon as it is, before Pay is read again", () => {
  render(<Pay onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: /Take attendance to be paid/ }));
  fireEvent.click(screen.getByText("sheet of k1"));
  expect(screen.queryByText("Take attendance to be paid")).toBeNull();
  expect(screen.getByText("Attendance saved")).toBeInTheDocument();
});

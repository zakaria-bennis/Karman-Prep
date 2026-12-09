// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// The Private hours sheet once a payment has gone through but adds no hours here (paid after the
// SAT day began, or still settling): it says so, and offers nothing to pick or pay (review of PR
// 477, 2026-12-08).
// the words the student reads, exactly: the route's late answer (asserted in
// api/schedule/hours/route.test.ts) and the sheet's own line for a payment still settling
const LATE = "Your payment went through.";
const SETTLING = "Your payment went through. Your hours will show here in a few minutes.";
let answer: Record<string, unknown> = { paid: false, late: true, said: LATE };
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "user_1" }) }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn() } }));
vi.mock("./homeworkMotion", () => ({ calm: () => true }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./scheduleMotion", () => ({
  confetti: vi.fn(),
  press: vi.fn(),
  useCount: (v: number) => v,
}));
const element = () => ({
  on: (event: string, done: (e: unknown) => void) =>
    event === "ready" && done({ availablePaymentMethods: {} }),
  mount: vi.fn(),
});
vi.mock("@stripe/stripe-js", () => ({
  loadStripe: async () => ({
    elements: () => ({ create: element, fetchUpdates: vi.fn(), submit: vi.fn() }),
    confirmCardPayment: async () => ({ paymentIntent: { status: "succeeded" } }),
  }),
}));

import Pay from "./SchedulePay";

const calls: { method: string; url: string }[] = [];
beforeEach(() => {
  answer = { paid: false, late: true, said: LATE };
  document.body.innerHTML = '<div class="kp-shell"></div>';
  calls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ method, url });
      const body =
        method === "POST"
          ? {
              clientSecret: "pi_test_secret",
              intentId: "pi_test",
              publishableKey: "pk_test_synthetic",
              card: { id: "pm_1", brand: "visa", last4: "4242" },
            }
          : method === "PATCH"
            ? { error: "Synthetic" }
            : answer;
      return new Response(JSON.stringify(body), { status: method === "PATCH" ? 500 : 200 });
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the hours sheet once a late payment has gone through", () => {
  async function payThenTold() {
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const payCard = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(payCard).toBeEnabled());
    await act(async () => fireEvent.click(payCard));
    return screen.findByRole("status");
  }

  it("a payment still settling: says it went through and the hours follow, in those words", async () => {
    answer = { paid: false, pending: true };
    expect((await payThenTold()).textContent).toBe(SETTLING);
    expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so, and shows no hour picker, no way to pay and no error", async () => {
    expect((await payThenTold()).textContent).toBe(LATE);
    expect(screen.queryByRole("group", { name: "How many hours" })).toBeNull();
    expect(screen.queryByRole("button", { name: /hour (fewer|more)/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "More ways to pay" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    // nothing is asked of the server after the answer
    const after = calls.length;
    await new Promise((done) => setTimeout(done, 300));
    expect(calls.length).toBe(after);
  });
});

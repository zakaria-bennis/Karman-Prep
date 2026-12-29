// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// The Private hours sheet once a payment has gone through but its hours are not here yet (still
// settling): it says so, and offers nothing to pick or pay (review of PR 477, 2026-12-08). Hours
// paid after the SAT day count at once like any others (founder, 2026-12-17).
// the words the student reads, exactly: the sheet's own line for a payment still settling
const SETTLING = "Your payment went through. Your hours will show here in a few minutes.";
let answer: Record<string, unknown> = { paid: false, pending: true };
/** The status the amount update (PATCH) and the paid check (GET) answer with. */
let patchStatus = 200;
let checkStatus = 200;
/** When set, an amount update (PATCH) waits for it: a change still on its way. */
let patchGate: Promise<void> | null = null;
/** When true, an amount update never answers (until it is given up on). */
let patchHang = false;
/** What Stripe's refresh of its own fields does after an amount is set. */
let updates: () => unknown = () => undefined;
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: true, userId: "user_1" }) }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn() } }));
vi.mock("./homeworkMotion", () => ({ calm: () => true }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("@/components/shared/confetti", () => ({ confetti: vi.fn() }));
vi.mock("./scheduleMotion", () => ({
  press: vi.fn(),
  useCount: (v: number) => v,
}));
/** The express (wallet) button's handlers, so a test can tap it. */
const wallet: Record<string, (e: unknown) => unknown> = {};
/** The "More ways to pay" fields' handlers (to choose a way, as Stripe's change event does). */
const fieldsOn: Record<string, (e: unknown) => unknown> = {};
let methods: Record<string, boolean> = {};
const element = (kind: string) => ({
  on: (event: string, done: (e: unknown) => unknown) => {
    if (kind === "expressCheckout") wallet[event] = done;
    if (kind === "payment") fieldsOn[event] = done;
    if (event === "ready")
      done({ availablePaymentMethods: kind === "expressCheckout" ? methods : {} });
  },
  mount: vi.fn(),
});
/** What the card confirm answers: a status, or a throw (the network). */
let cardAnswer: () => Promise<unknown> = async () => ({ paymentIntent: { status: "succeeded" } });
const walletConfirm = vi.fn(async () => ({ paymentIntent: { status: "succeeded" } }));
/** When true, Stripe's script cannot be fetched (an ad blocker, a dropped connection). */
let scriptBlocked = false;
/** When true, Stripe's script never answers. */
let scriptHangs = false;
/** When set, our own server opens no payment and says this. */
let refused: string | null = null;
vi.mock("@stripe/stripe-js/pure", () => ({
  loadStripe: async () => {
    if (scriptHangs) return new Promise(() => {});
    if (scriptBlocked) throw new Error("Failed to load Stripe.js");
    return stripe();
  },
}));
const stripe = () => ({
  elements: () => ({ create: element, fetchUpdates: () => updates(), submit: async () => ({}) }),
  confirmCardPayment: async () => (confirmed(), cardAnswer()),
  confirmPayment: walletConfirm,
});

import Pay from "./SchedulePay";

const calls: { method: string; url: string; body?: string }[] = [];
const confirmed = vi.fn();
beforeEach(() => {
  answer = { paid: false, pending: true };
  patchStatus = 200;
  checkStatus = 200;
  patchGate = null;
  patchHang = false;
  scriptBlocked = false;
  scriptHangs = false;
  refused = null;
  updates = () => undefined;
  confirmed.mockClear();
  walletConfirm.mockClear();
  methods = {};
  cardAnswer = async () => ({ paymentIntent: { status: "succeeded" } });
  for (const k of Object.keys(wallet)) delete wallet[k];
  for (const k of Object.keys(fieldsOn)) delete fieldsOn[k];
  // jsdom has no matchMedia; the sheet asks it whether this is a phone (for Apple Pay)
  window.matchMedia = ((query: string) => ({ matches: true, media: query })) as never;
  document.body.innerHTML = '<div class="kp-shell"></div>';
  calls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ method, url, body: init?.body as string | undefined });
      if (method === "PATCH" && patchGate) await patchGate;
      if (method === "PATCH" && patchHang)
        return new Promise<Response>((_, fail) =>
          init?.signal?.addEventListener("abort", () =>
            fail(new DOMException("Aborted", "AbortError"))
          )
        );
      if (method === "POST" && refused)
        return new Response(JSON.stringify({ error: refused }), { status: 502 });
      const body =
        method === "POST"
          ? {
              clientSecret: "pi_test_secret",
              intentId: "pi_test",
              publishableKey: "pk_test_synthetic",
              card: { id: "pm_1", brand: "visa", last4: "4242" },
            }
          : method === "PATCH"
            ? patchStatus === 200
              ? { ok: true }
              : { error: "Synthetic" }
            : checkStatus === 200
              ? answer
              : { error: "Synthetic" };
      const status = method === "PATCH" ? patchStatus : method === "GET" ? checkStatus : 200;
      return new Response(JSON.stringify(body), { status });
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the hours sheet once a payment has gone through but is still settling", () => {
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

  it("shows no hour picker, no way to pay and no error", async () => {
    expect((await payThenTold()).textContent).toBe(SETTLING);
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

describe("the hours sheet when our own server stumbles (sweep, 2026-12-09)", () => {
  async function press() {
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const payCard = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(payCard).toBeEnabled());
    await act(async () => fireEvent.click(payCard));
  }

  it("never says nothing was charged when Stripe took the payment and the check failed", async () => {
    checkStatus = 500;
    await press();
    expect((await screen.findByRole("status")).textContent).toBe(SETTLING);
    expect(document.body.textContent).not.toContain("Nothing was charged");
    expect(screen.queryByRole("button", { name: /^Pay/ })).toBeNull();
  });

  it("charges nothing when the amount on screen could not be set", async () => {
    patchStatus = 500;
    await press();
    expect(await screen.findByText("That amount could not be set. Try again.")).toBeTruthy();
    expect(confirmed).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /^Pay \$/ })).toBeEnabled();
  });
});

describe("the hours sheet after review (2026-12-09)", () => {
  const BANK =
    "Your bank payment is on its way. Your hours will show here once it clears, in 1 to 2 business days.";
  const UNKNOWN =
    "We couldn't confirm your payment yet. If it went through, your hours will show here in a few minutes.";
  async function open() {
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const payCard = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(payCard).toBeEnabled());
    return payCard;
  }
  const patches = () => calls.filter((c) => c.method === "PATCH").length;

  it("opens the wallet only once the hours on screen are set on the payment", async () => {
    methods = { applePay: true };
    await open();
    // the sheet sets its own hours once when it opens
    const opened = patches();
    fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
    const resolve = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject: vi.fn() });
    });
    // the change still waiting was sent at the tap, and the wallet opened after it was set
    expect(patches()).toBe(opened + 1);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("never opens the wallet when the new hours could not be set", async () => {
    methods = { applePay: true };
    patchStatus = 500;
    await open();
    fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
    const resolve = vi.fn();
    const reject = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject });
      await new Promise((done) => setTimeout(done, 950));
    });
    expect(resolve).not.toHaveBeenCalled();
    // the wallet is told no, and the page says why
    expect(reject).toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("That amount could not be set. Try again.");
    expect(screen.getByRole("button", { name: "One hour more" })).toBeEnabled();
  });

  it("sets the hours on screen again when the sheet is reopened (picked 5, closed, reopened on 1)", async () => {
    methods = { applePay: true };
    await open();
    fireEvent.click(screen.getByRole("button", { name: /^5/ }));
    await act(async () => new Promise((done) => setTimeout(done, 300)));
    cleanup();
    document.body.innerHTML = '<div class="kp-shell"></div>';
    const before = calls.length;
    await open();
    const sent = calls.slice(before).filter((c) => c.method === "PATCH");
    expect(sent.map((c) => JSON.parse(c.body ?? "{}").hours)).toEqual([1]);
    const resolve = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject: vi.fn() });
    });
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("keeps the hours still while a wallet's own sheet is open, until it is closed", async () => {
    methods = { applePay: true };
    await open();
    await act(async () => {
      await wallet.click({ resolve: vi.fn(), reject: vi.fn() });
    });
    expect(screen.getByRole("button", { name: "One hour more" })).toBeDisabled();
    await act(async () => {
      wallet.cancel({});
    });
    expect(screen.getByRole("button", { name: "One hour more" })).toBeEnabled();
  });

  it("charges nothing in the wallet when the hours changed and were not set", async () => {
    methods = { applePay: true };
    patchStatus = 500;
    await open();
    fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
    await act(async () => new Promise((done) => setTimeout(done, 300)));
    const paymentFailed = vi.fn();
    await act(async () => {
      await wallet.confirm({ paymentFailed });
    });
    expect(paymentFailed).toHaveBeenCalled();
    expect(walletConfirm).not.toHaveBeenCalled();
  });

  it("makes one payment for a double press of Pay", async () => {
    let release = (_: unknown) => {};
    cardAnswer = () => new Promise((done) => (release = done));
    const payCard = await open();
    await act(async () => {
      fireEvent.click(payCard);
      fireEvent.click(payCard);
      await new Promise((done) => setTimeout(done, 50));
    });
    expect(confirmed).toHaveBeenCalledTimes(1);
    // the hours cannot change while it pays
    expect(screen.getByRole("button", { name: "One hour more" })).toBeDisabled();
    await act(async () => release({ paymentIntent: { status: "succeeded" } }));
  });

  it("says a bank payment clears in 1 to 2 business days", async () => {
    answer = { paid: false, pending: true };
    walletConfirm.mockResolvedValueOnce({ paymentIntent: { status: "processing" } });
    await open();
    fireEvent.click(screen.getByRole("button", { name: "More ways to pay" }));
    await act(async () => {
      fieldsOn.change({ value: { type: "us_bank_account" } });
    });
    const payFields = screen.getAllByRole("button", { name: /^Pay \$/ }).at(-1)!;
    await act(async () => fireEvent.click(payFields));
    expect((await screen.findByRole("status")).textContent).toBe(BANK);
  });

  it("keeps the went-through line for a card that comes back processing", async () => {
    answer = { paid: false, pending: true };
    cardAnswer = async () => ({ paymentIntent: { status: "processing" } });
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect((await screen.findByRole("status")).textContent).toBe(SETTLING);
  });

  it("checks with the server when Pay is pressed again on a payment that went through", async () => {
    answer = { paid: false, pending: true };
    cardAnswer = async () => ({
      error: {
        code: "payment_intent_unexpected_state",
        message: "Stripe's own words",
        payment_intent: { status: "succeeded" },
      },
    });
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect((await screen.findByRole("status")).textContent).toBe(SETTLING);
    expect(document.body.textContent).not.toContain("Stripe's own words");
  });

  it("says the outcome is not known yet when the connection drops, and keeps Pay", async () => {
    cardAnswer = async () => {
      throw new TypeError("Load failed");
    };
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect(await screen.findByText(UNKNOWN)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Pay \$/ })).toBeEnabled();
  });
});

describe("the hours sheet, third review (2026-12-09)", () => {
  async function open() {
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const payCard = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(payCard).toBeEnabled());
    return payCard;
  }
  const hoursSent = (from = 0) =>
    calls
      .slice(from)
      .filter((c) => c.method === "PATCH")
      .map((c) => JSON.parse(c.body ?? "{}").hours);

  it("tries the amount again at a wallet tap when the first try on opening failed", async () => {
    methods = { applePay: true };
    patchStatus = 500;
    await open();
    await act(async () => new Promise((done) => setTimeout(done, 50)));
    patchStatus = 200;
    const before = calls.length;
    const resolve = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject: vi.fn() });
    });
    expect(hoursSent(before)).toEqual([1]);
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("sends a reopened sheet's hours after the last sheet's change, so the server ends on them", async () => {
    methods = { applePay: true };
    await open();
    let release = () => {};
    patchGate = new Promise<void>((done) => (release = done));
    const before = calls.length;
    fireEvent.click(screen.getByRole("button", { name: /^5/ }));
    await act(async () => new Promise((done) => setTimeout(done, 300)));
    const picked = calls.length;
    expect(hoursSent(before)).toEqual([5]);
    cleanup();
    document.body.innerHTML = '<div class="kp-shell"></div>';
    await open();
    // the reopened sheet's 1 waits for the 5 still on its way
    expect(hoursSent(picked)).toEqual([]);
    patchGate = null;
    await act(async () => {
      release();
      await new Promise((done) => setTimeout(done, 50));
    });
    expect(hoursSent(picked)).toEqual([1]);
  });

  it("opens the wallet even when Stripe's refresh of its fields fails", async () => {
    methods = { applePay: true };
    updates = () => Promise.reject(new Error("synthetic"));
    await open();
    fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
    const resolve = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject: vi.fn() });
    });
    expect(resolve).toHaveBeenCalledTimes(1);
  });

  it("never says a payment cancelled in Stripe went through", async () => {
    cardAnswer = async () => ({
      error: {
        code: "payment_intent_unexpected_state",
        message: "Stripe's own words",
        payment_intent: { status: "canceled" },
      },
    });
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect(await screen.findByText("The payment did not go through.")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.body.textContent).not.toContain("Stripe's own words");
  });
});

describe("the hours sheet, PR 565 review (2026-12-09)", () => {
  const UNKNOWN =
    "We couldn't confirm your payment yet. If it went through, your hours will show here in a few minutes.";
  async function open() {
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const payCard = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(payCard).toBeEnabled());
    return payCard;
  }

  it("gives up on an amount change that never answers, says so, and frees the next change", async () => {
    await open();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      patchHang = true;
      fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_500);
      });
      expect(screen.getByRole("alert").textContent).toBe(
        "That amount could not be set. Try again."
      );
      patchHang = false;
      const before = calls.length;
      fireEvent.click(screen.getByRole("button", { name: "One hour more" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      const sent = calls.slice(before).filter((c) => c.method === "PATCH");
      expect(sent.map((c) => JSON.parse(c.body ?? "{}").hours)).toEqual([3]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("checks with the server when Stripe gives no status, and never says it did not go through", async () => {
    answer = { paid: false };
    cardAnswer = async () => ({
      error: { code: "payment_intent_unexpected_state", message: "Stripe's own words" },
    });
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect(await screen.findByText(UNKNOWN)).toBeTruthy();
    expect(document.body.textContent).not.toContain("did not go through");
    expect(calls.some((c) => c.method === "GET" && c.url.includes("intent="))).toBe(true);
  });

  it("says it went through when Stripe gives no status and the server knows it was paid", async () => {
    answer = { paid: false, pending: true };
    cardAnswer = async () => ({ error: { code: "payment_intent_unexpected_state" } });
    const payCard = await open();
    await act(async () => fireEvent.click(payCard));
    expect((await screen.findByRole("status")).textContent).toBe(SETTLING);
  });

  it("sets the amount again before the wallet opens after failed changes (3, then 5 lost, then 3 lost)", async () => {
    methods = { applePay: true };
    await open();
    const wait = () => act(async () => new Promise((done) => setTimeout(done, 300)));
    const step = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    step("One hour more");
    step("One hour more");
    await wait();
    // the server may have applied 5 before its answer was lost; then 3 fails too
    patchStatus = 500;
    step("One hour more");
    step("One hour more");
    await wait();
    step("One hour fewer");
    step("One hour fewer");
    await wait();
    patchStatus = 200;
    const before = calls.length;
    const resolve = vi.fn();
    await act(async () => {
      await wallet.click({ resolve, reject: vi.fn() });
    });
    const sent = calls.slice(before).filter((c) => c.method === "PATCH");
    expect(sent.map((c) => JSON.parse(c.body ?? "{}").hours)).toEqual([3]);
    expect(resolve).toHaveBeenCalledTimes(1);
  });
});

describe("the hours sheet when Stripe's script does not load (2026-12-29)", () => {
  async function payKept() {
    // the payment is kept for the tab: pay the one an earlier test left, so this one is opened new
    const first = render(<Pay onPaid={() => {}} onClose={() => {}} />);
    const kept = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(kept).toBeEnabled());
    await act(async () => fireEvent.click(kept));
    await screen.findByText(SETTLING);
    first.unmount();
  }

  it("says so in plain words, and Try again opens the payment", async () => {
    await payKept();
    scriptBlocked = true;
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    expect((await screen.findByRole("alert")).textContent).toMatch(/^The payment didn't load\./);
    scriptBlocked = false;
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    const pay = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(pay).toBeEnabled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the message and Try again when hours are picked, then opens the payment for them", async () => {
    await payKept();
    scriptBlocked = true;
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    await screen.findByRole("button", { name: "Try again" });
    fireEvent.click(screen.getByRole("button", { name: /^5 ?hours$/ }));
    // past the wait before a change of hours is sent
    await act(() => new Promise((done) => setTimeout(done, 300)));
    expect(screen.getByRole("alert").textContent).toContain("The payment didn't load.");

    scriptBlocked = false;
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    const pay = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(pay).toBeEnabled());
    expect(screen.queryByRole("alert")).toBeNull();
    const set = calls.filter((c) => c.method === "PATCH").at(-1);
    expect(JSON.parse(set?.body ?? "{}")).toEqual({ intentId: "pi_test", hours: 5 });
  });

  it("gives up after 15 seconds when the script never answers, and Try again opens a new payment", async () => {
    await payKept();
    scriptHangs = true;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<Pay onPaid={() => {}} onClose={() => {}} />);
      await act(() => vi.advanceTimersByTimeAsync(14_000));
      expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
      await act(() => vi.advanceTimersByTimeAsync(1_500));
      expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
      expect(screen.getByRole("alert").textContent).toMatch(/^The payment didn't load\./);
    } finally {
      vi.useRealTimers();
    }
    scriptHangs = false;
    const before = calls.length;
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    const pay = await screen.findByRole("button", { name: /^Pay \$/ });
    await waitFor(() => expect(pay).toBeEnabled());
    expect(calls.slice(before).filter((c) => c.method === "POST")).toHaveLength(1);
  });

  it("offers Try again when our server could not open the payment, not when it refuses it", async () => {
    await payKept();
    refused = "The payment could not be opened.";
    const first = render(<Pay onPaid={() => {}} onClose={() => {}} />);
    expect((await screen.findByRole("alert")).textContent).toBe(refused);
    refused = null;
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Pay \$/ })).toBeEnabled());
    first.unmount();

    await payKept();
    refused = "Extra hours come with Private.";
    render(<Pay onPaid={() => {}} onClose={() => {}} />);
    expect((await screen.findByRole("alert")).textContent).toBe(refused);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("the second tap of a double tap does not close the sheet it opened", async () => {
    const closed = vi.fn();
    render(<Pay onPaid={() => {}} onClose={closed} />);
    const shade = screen.getByRole("dialog").previousElementSibling!;
    fireEvent.click(shade);
    expect(closed).not.toHaveBeenCalled();
    await new Promise((done) => setTimeout(done, 450));
    fireEvent.click(shade);
    expect(closed).toHaveBeenCalledOnce();
  });
});

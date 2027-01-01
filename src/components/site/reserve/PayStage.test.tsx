// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const m = vi.hoisted(() => ({ loadStripe: vi.fn() }));
vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: m.loadStripe }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("./Paid", () => ({ default: () => null }));
import Unpaid from "./Unpaid";
import PayStage, { type PayStageProps } from "./PayStage";

const props: PayStageProps = {
  flow: "plan",
  settle: vi.fn(),
  clientSecret: "cs_test_made_up_secret",
  tapSecret: "",
  publishableKey: "pk_test_made_up",
  back: "/pricing",
  title: "Pay",
  what: "Practice",
  amount: "$39",
  price: "$39",
  later: null,
  includes: [],
  promise: "",
  email: "family@example.com",
  phone: "",
  promo: false,
  legal: {
    terms: { href: "/terms", label: "Terms of Service" },
    privacy: { href: "/privacy", label: "Privacy Policy" },
  },
  paid: {} as PayStageProps["paid"],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
});

/** The failed load ends the wait: the message shows, the shimmer goes, and Pay charges nothing. */
async function expectLoadError(container: HTMLElement) {
  expect(await screen.findByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.load);
  await waitFor(() => expect(container.querySelector(".co")).toHaveAttribute("data-ready"));
  expect(container.querySelector(".co-wait")).toBeNull();
  // no empty one-tap slot and "Or" above the message
  expect(container.querySelector(".co-fast")).toHaveAttribute("data-off");
  // with no checkout opened, Pay is off, and Try again is the way on
  const go = container.querySelector(".co-go")!;
  expect(go).toBeDisabled();
  expect(screen.getByRole("button", { name: RESERVE.payPage.again })).toBeEnabled();
  fireEvent.click(go);
  expect(go).not.toHaveAttribute("data-busy");
  expect(container.querySelector("#co-phone-msg")).toBeNull();
}

it("shows the load error, not the shimmer, when Stripe gives nothing back (no key)", async () => {
  m.loadStripe.mockResolvedValue(null);
  const { container } = render(<PayStage {...props} />);
  await expectLoadError(container);
});

it("shows the load error, not the shimmer, when Stripe cannot open the checkout", async () => {
  m.loadStripe.mockResolvedValue({
    initCheckoutElementsSdk: () => ({
      loadActions: async () => ({ type: "error", error: { message: "made up" } }),
    }),
  });
  const { container } = render(<PayStage {...props} />);
  await expectLoadError(container);
});

it("shows the load error, not the shimmer, when Stripe throws while opening", async () => {
  m.loadStripe.mockRejectedValue(new Error("made up"));
  const { container } = render(<PayStage {...props} />);
  await expectLoadError(container);
  expect(console.error).toHaveBeenCalledTimes(1);
});

/** A request that never answers: neither succeeds nor fails. */
const never = () => new Promise<never>(() => {});

/** Moves the fake clock on and lets React show what changed. */
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

it("gives up after 15 seconds when Stripe's script never answers", async () => {
  vi.useFakeTimers();
  m.loadStripe.mockReturnValue(never());
  const { container } = render(<PayStage {...props} />);
  await wait(14_900);
  expect(container.querySelector(".co-wait")).not.toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  await wait(100);
  vi.useRealTimers();
  await expectLoadError(container);
});

/** A checkout Stripe opens, with just enough of its pieces for the page to draw. */
function openingCheckout(answer: () => Promise<unknown>) {
  const list = { on: vi.fn(), mount: vi.fn() };
  const session = {
    total: {
      subtotal: { minorUnitsAmount: 3900 },
      discount: { minorUnitsAmount: 0 },
      total: { minorUnitsAmount: 3900 },
    },
  };
  m.loadStripe.mockResolvedValue({
    initCheckoutElementsSdk: () => ({
      loadActions: answer,
      on: vi.fn(),
      createPaymentElement: () => list,
    }),
  });
  return { list, actions: { getSession: () => session } };
}

it("gives up after 15 seconds when Stripe's checkout never opens, and ignores a late answer", async () => {
  vi.useFakeTimers();
  let late: (v: unknown) => void = () => {};
  const { list, actions } = openingCheckout(() => new Promise((resolve) => (late = resolve)));
  const { container } = render(<PayStage {...props} />);
  await wait(15_000);
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.load);
  expect(container.querySelector(".co-fast")).toHaveAttribute("data-off");
  // Stripe answers after the page gave up: its fields are not drawn under the message
  late({ type: "success", actions });
  await wait(5_000);
  expect(list.mount).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.load);
});

it.each(["blocked", "never answering"])(
  "Try again opens the payment after Stripe's script was %s",
  async (how) => {
    vi.useFakeTimers();
    if (how === "blocked") m.loadStripe.mockRejectedValue(new Error("made up"));
    else m.loadStripe.mockReturnValue(never());
    const { container } = render(<PayStage {...props} />);
    await wait(15_000);
    expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.load);
    const { list, actions } = openingCheckout(async () => ({ type: "success", actions }));
    fireEvent.click(screen.getByRole("button", { name: RESERVE.payPage.again }));
    // the shimmer is back while it opens, and the message is gone
    expect(container.querySelector(".co-wait")).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    await wait(4_000);
    expect(list.mount).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".co")).toHaveAttribute("data-ready");
    expect(container.querySelector(".co-go")).toBeEnabled();
    expect(screen.queryByRole("button", { name: RESERVE.payPage.again })).toBeNull();
    await wait(20_000);
    expect(screen.queryByRole("alert")).toBeNull();
  }
);

it("does not give up on a checkout that opened in time", async () => {
  vi.useFakeTimers();
  const { list, actions } = openingCheckout(async () => ({ type: "success", actions }));
  const { container } = render(<PayStage {...props} />);
  await wait(4_000); // past the 3.5 s one-tap wait: ready
  expect(container.querySelector(".co")).toHaveAttribute("data-ready");
  expect(list.mount).toHaveBeenCalledTimes(1);
  await wait(20_000);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(container.querySelector(".co-fast")).toHaveAttribute("data-off"); // no one-tap checkout here
});

it("leaves no timer behind when the page closes while loading", async () => {
  vi.useFakeTimers();
  m.loadStripe.mockReturnValue(never());
  const { unmount } = render(<PayStage {...props} />);
  await wait(1_000);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("opens the card list without the one-tap buttons when their checkout never answers", async () => {
  vi.useFakeTimers();
  const list = { on: vi.fn(), mount: vi.fn() };
  const session = {
    total: {
      subtotal: { minorUnitsAmount: 3900 },
      discount: { minorUnitsAmount: 0 },
      total: { minorUnitsAmount: 3900 },
    },
  };
  const actions = { getSession: () => session };
  m.loadStripe.mockResolvedValue({
    initCheckoutElementsSdk: ({ clientSecret }: { clientSecret: string }) => ({
      // the card checkout answers after a second; the one-tap checkout never does
      loadActions: () =>
        clientSecret === props.clientSecret
          ? new Promise((resolve) => setTimeout(() => resolve({ type: "success", actions }), 1000))
          : never(),
      on: vi.fn(),
      createPaymentElement: () => list,
    }),
  });
  const { container, unmount } = render(<PayStage {...props} tapSecret="cs_test_made_up_tap" />);
  await wait(1_000 + 3_500 + 100);
  expect(list.mount).toHaveBeenCalledTimes(1);
  expect(container.querySelector(".co")).toHaveAttribute("data-ready");
  expect(container.querySelector(".co-fast")).toHaveAttribute("data-off");
  expect(screen.queryByRole("alert")).toBeNull();
  await wait(20_000); // well past the 15 s limit: still no message
  expect(screen.queryByRole("alert")).toBeNull();
  unmount();
});

it("leaves no timer behind when the page closes while waiting on the one-tap checkout", async () => {
  vi.useFakeTimers();
  m.loadStripe.mockResolvedValue({
    initCheckoutElementsSdk: ({ clientSecret }: { clientSecret: string }) => ({
      loadActions: () =>
        clientSecret === props.clientSecret
          ? Promise.resolve({ type: "success", actions: { getSession: () => ({}) } })
          : never(),
    }),
  });
  const { unmount } = render(<PayStage {...props} tapSecret="cs_test_made_up_tap" />);
  await wait(1_000); // the card checkout has answered; the one-tap wait is running
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("a plan with free days says under its button what is due if the card had them before", async () => {
  m.loadStripe.mockResolvedValue(null);
  const trial = {
    steps: [{ when: "Today", what: "You pay $0." }],
    go: "Start",
    going: "Starting",
    today: "today",
    under: "$0 today, or {amount} today",
    charged: "charged",
  };
  const { container } = render(<PayStage {...props} trial={trial} />);
  expect(container.querySelector(".co-under")).toHaveTextContent("$0 today, or $39 today");
});

it("says what the payment changes above every way to pay, the one-tap ones too", async () => {
  m.loadStripe.mockResolvedValue(null);
  const { container } = render(<PayStage {...props} info="Pro opens February 15." />);
  const info = screen.getByText("Pro opens February 15.");
  const fast = container.querySelector(".co-fast")!;
  expect(info.compareDocumentPosition(fast) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("pressed on two devices at once: the one that was too late loads again, and says it is paid already", async () => {
  const confirm = vi.fn(async () => ({
    type: "error",
    error: { code: null, message: "This checkout is no longer open." },
  }));
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: { ...actions, confirm },
  }));
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload });
  // the other payment is written a moment after it is taken
  const payable = vi.fn(async () => false);
  payable.mockResolvedValueOnce(true as never).mockResolvedValueOnce(true as never);
  vi.useFakeTimers();
  const { container } = render(<PayStage {...props} phone="5125550142" payable={payable} />);
  await wait(4_000);
  fireEvent.click(container.querySelector(".co-go")!);
  await wait(0);
  expect(reload).not.toHaveBeenCalled();
  await wait(3_000);
  expect(reload).toHaveBeenCalledTimes(1);
  cleanup();
  render(<Unpaid paid />);
  expect(screen.getByText(RESERVE.payPage.errors.twice)).toBeInTheDocument();
  cleanup();
  render(<Unpaid paid />);
  expect(screen.queryByText(RESERVE.payPage.errors.twice)).toBeNull();
});

it("charges only while the page may still be paid: not once hours were bought in another tab", async () => {
  const confirm = vi.fn(async () => ({
    type: "error",
    error: { code: "paymentFailed", message: "made up" },
  }));
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: { ...actions, confirm },
  }));
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload });
  const payable = vi.fn(async () => true);
  vi.useFakeTimers();
  const { container } = render(<PayStage {...props} phone="5125550142" payable={payable} />);
  await wait(4_000);
  const press = async () => {
    fireEvent.click(container.querySelector(".co-go")!);
    await wait(0);
  };
  // the answer never came: nothing is charged, and the page can be tried again
  payable.mockRejectedValueOnce(new Error("made up"));
  await press();
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.unasked);
  payable.mockResolvedValueOnce(true);
  await press();
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
  // no longer: the page loads again, which says why
  payable.mockResolvedValueOnce(false);
  await press();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(confirm).toHaveBeenCalledTimes(1);
  // and the page that comes says at the button that nothing was charged (2027-01-01: it said nothing there)
  cleanup();
  const again = () =>
    render(<PayStage {...props} what="The class in June" info="10 hours were just added." />);
  again();
  await wait(4_000);
  expect(screen.getByRole("alert")).toHaveTextContent(
    `${RESERVE.payPage.errors.changed} This page is now for: The class in June. 10 hours were just added.`
  );
  cleanup();
  again();
  await wait(4_000);
  expect(screen.queryByRole("alert")).toBeNull();
  vi.unstubAllGlobals();
});

it("says so when a payment gets no answer, and when Karman could not be asked nothing is charged", async () => {
  const confirm = vi.fn(() => new Promise(() => {}));
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: { ...actions, confirm },
  }));
  vi.useFakeTimers();
  const payable = vi.fn<() => Promise<boolean>>().mockReturnValueOnce(new Promise(() => {}));
  payable.mockResolvedValueOnce(true);
  const { container } = render(<PayStage {...props} phone="5125550142" payable={payable} />);
  await wait(4_000);
  const go = container.querySelector(".co-go")!;
  fireEvent.click(go);
  await wait(16_000);
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.unasked);
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(go);
  await wait(1_000);
  expect(screen.queryByRole("alert")).toBeNull();
  await wait(16_000);
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.slow);
  expect(go).toHaveAttribute("data-busy");
});

it("brings a declined card's reason into view: under the button it is past a phone's screen", async () => {
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: {
      ...actions,
      confirm: async () => ({ type: "error", error: { message: "Your card was declined." } }),
    },
  }));
  const shown: string[] = [];
  Element.prototype.scrollIntoView = function (this: Element) {
    shown.push(this.textContent ?? "");
  };
  vi.useFakeTimers();
  const { container } = render(<PayStage {...props} phone="5125550142" />);
  await wait(4_000);
  fireEvent.click(container.querySelector(".co-go")!);
  await wait(0);
  expect(screen.getByRole("alert")).toHaveTextContent("Your card was declined.");
  expect(shown).toContain("Your card was declined.");
});

it("says at the button that a plan renews, and shows a code that lowers the payment after the free days", async () => {
  const minor = (n: number) => ({ minorUnitsAmount: n });
  const session = (recurring: unknown) => ({
    total: { subtotal: minor(0), discount: minor(0), total: minor(0) },
    discountAmounts: [{ promotionCode: "HALF", displayName: "HALF", percentOff: 50, recurring }],
    recurring: { dueNext: { total: minor(9950) } },
  });
  const shown = async (recurring: unknown) => {
    const { actions } = openingCheckout(async () => ({
      type: "success",
      actions: { ...actions, getSession: () => session(recurring) },
    }));
    vi.useFakeTimers();
    const { container, unmount } = render(
      <PayStage
        {...props}
        promo
        trial={{
          steps: [{ when: "January 4", what: "Your first payment, {first}." }],
          ...{
            go: "Start",
            going: "Starting",
            today: "today",
            under: "Or {amount} today.",
            charged: "",
          },
        }}
        renews={{ price: 199, line: "Renews every 3 months for {amount} until you cancel." }}
      />
    );
    await wait(4_000);
    const text = container.textContent ?? "";
    unmount();
    vi.useRealTimers();
    return text;
  };
  const once = await shown(null);
  for (const line of ["Your first payment, $99.50.", "HALF", "-$99.50", "Or $99.50 today."])
    expect(once).toContain(line);
  expect(once).toContain("Renews every 3 months for $199 until you cancel.");
  expect(await shown({ type: "forever" })).toContain("Renews every 3 months for $99.50 until");
  expect(await shown({ type: "repeating", durationInMonths: 6 })).toContain(
    "Your code lasts 6 months. Renews every 3 months for $199"
  );
});

it("once paid, no longer offers to send the seat to a parent", async () => {
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: {
      ...actions,
      confirm: async () => ({
        type: "success",
        session: { id: "cs_test_1", total: { total: { minorUnitsAmount: 9500 } } },
      }),
    },
  }));
  vi.useFakeTimers();
  const { container } = render(
    <PayStage
      {...props}
      phone="5125550142"
      settle={async () => ({ state: "paid" as const })}
      below={<p>Send this to my parent</p>}
    />
  );
  await wait(4_000);
  expect(container).toHaveTextContent("Send this to my parent");
  fireEvent.click(container.querySelector(".co-go")!);
  await wait(0);
  expect(container).not.toHaveTextContent("Send this to my parent");
});

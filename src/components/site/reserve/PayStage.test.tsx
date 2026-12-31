// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const m = vi.hoisted(() => ({ loadStripe: vi.fn() }));
vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: m.loadStripe }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("./Paid", () => ({ default: () => null }));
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

it("charges only while the page may still be paid: not once hours were bought in another tab", async () => {
  const confirm = vi.fn(async () => ({ type: "error", error: { message: "made up" } }));
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: { ...actions, confirm },
  }));
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload });
  const payable = vi.fn<() => Promise<boolean>>();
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
  expect(screen.getByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.pay);
  payable.mockResolvedValueOnce(true);
  await press();
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(reload).not.toHaveBeenCalled();
  // no longer: the page loads again, which says why
  payable.mockResolvedValueOnce(false);
  await press();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(confirm).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});

it("takes a one-tap payment only with a mobile number, and keeps the one typed", async () => {
  const heard: Record<string, (e: unknown) => unknown> = {};
  const confirm = vi.fn(async () => ({
    type: "success",
    session: { id: "cs_test_1", total: { total: { minorUnitsAmount: 3900 } } },
  }));
  const { list, actions } = openingCheckout(never);
  m.loadStripe.mockResolvedValue({
    initCheckoutElementsSdk: () => ({
      loadActions: async () => ({ type: "success", actions: { ...actions, confirm } }),
      on: vi.fn(),
      createPaymentElement: () => list,
      createExpressCheckoutElement: () => ({
        on: (name: string, f: (e: unknown) => unknown) => (heard[name] = f),
        mount: vi.fn(),
      }),
    }),
  });
  const settle = vi.fn(async () => ({ state: "paid" as const, phone: "" }));
  const { container } = render(<PayStage {...props} phone="" tapSecret="tap" settle={settle} />);
  await waitFor(() => expect(heard.confirm).toBeDefined());
  // no number: a press goes to the field, which says why, and nothing could be charged
  const cover = container.querySelector(".co-ask")!;
  fireEvent.click(cover);
  const field = container.querySelector<HTMLInputElement>("#co-phone")!;
  expect(document.activeElement).toBe(field);
  expect(container.querySelector("#co-phone-msg")).toHaveTextContent(RESERVE.errors.phone);
  const paymentFailed = vi.fn();
  await act(async () => void (await heard.confirm({ paymentFailed })));
  expect(paymentFailed).toHaveBeenCalled();
  expect(confirm).not.toHaveBeenCalled();
  // typed after the buttons were drawn: they are free
  fireEvent.change(field, { target: { value: "5125550142" } });
  expect(container.querySelector(".co-ask")).toBeNull();
  await act(async () => void (await heard.confirm({ paymentFailed: vi.fn() })));
  expect(settle).toHaveBeenCalledWith("cs_test_1", "+15125550142");
});

it("asks for the student between the contact and the payment, and says plainly what is missing", async () => {
  const { actions } = openingCheckout(async () => ({ type: "success", actions }));
  const { container } = render(
    <PayStage
      {...props}
      phone="(512) 555-0142"
      student={{ w: PRIVATE_ORDER.who, whose: true, first: { self: false, name: "", email: "" } }}
    />
  );
  await waitFor(() => expect(container.querySelector(".co")).toHaveAttribute("data-ready"));
  const heads = [...container.querySelectorAll(".co-part h2")].map((h) => h.textContent);
  expect(heads.indexOf(PRIVATE_ORDER.who.ask)).toBe(1);
  fireEvent.click(container.querySelector(".co-go")!);
  expect(await screen.findByText(PRIVATE_ORDER.who.errors.name)).toBeTruthy();
  expect(document.activeElement?.id).toBe("co-student-name");
  // the hours are their own: nothing more is asked
  fireEvent.click(screen.getByLabelText(PRIVATE_ORDER.who.whose.self));
  expect(container.querySelector("#co-student-name")).toBeNull();
});

it("a number that is only hinted at may be left alone: none is sent, and the payment goes on", async () => {
  const confirm = vi.fn(async () => ({ type: "error", error: { message: "made up" } }));
  const { actions } = openingCheckout(async () => ({
    type: "success",
    actions: { ...actions, confirm },
  }));
  const payable = vi.fn(async () => true);
  vi.useFakeTimers();
  const { container } = render(
    <PayStage {...props} phone="" phoneHint="•••• 0142" payable={payable} />
  );
  await wait(4_000);
  fireEvent.click(container.querySelector(".co-go")!);
  await wait(0);
  expect(payable).toHaveBeenCalledWith(expect.objectContaining({ phone: "" }));
  expect(confirm).toHaveBeenCalledWith({ redirect: "if_required" });
});

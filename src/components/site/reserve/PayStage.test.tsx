// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { RESERVE } from "@/lib/marketing/reserve-copy";

const m = vi.hoisted(() => ({ loadStripe: vi.fn() }));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: m.loadStripe }));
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
  legal: [],
  paid: {} as PayStageProps["paid"],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

/** The failed load ends the wait: the message shows, the shimmer goes, and Pay charges nothing. */
async function expectLoadError(container: HTMLElement) {
  expect(await screen.findByRole("alert")).toHaveTextContent(RESERVE.payPage.errors.load);
  await waitFor(() => expect(container.querySelector(".co")).toHaveAttribute("data-ready"));
  expect(container.querySelector(".co-wait")).toBeNull();
  // with no checkout opened, Pay stops at once: it does not start paying or ask for the phone number
  const go = container.querySelector(".co-go")!;
  fireEvent.click(go);
  expect(go).not.toHaveAttribute("data-busy");
  expect(container.querySelector("#co-phone-msg")).toBeNull();
}

it("shows the load error, not the shimmer, when the browser blocks Stripe's script", async () => {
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

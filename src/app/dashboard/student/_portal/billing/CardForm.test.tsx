// @vitest-environment jsdom
// The card form in Billing when Stripe's script does not come: it says so, and Try again opens it.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ loadStripe: vi.fn(), setup: vi.fn() }));
vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: m.loadStripe }));
vi.mock("@/lib/portal/billing-actions", () => ({
  actionCardSetup: m.setup,
  actionCardSaved: vi.fn(),
}));
import { CardForm } from "./CardForm";
import { WORDS } from "./words";

/** Stripe with just enough of its pieces; its fields say `event` once they are placed. */
function stripe(event: "ready" | "loaderror" | null) {
  const on: Record<string, () => void> = {};
  const fields = {
    on: (name: string, heard: () => void) => (on[name] = heard),
    mount: vi.fn(() => event && on[event]()),
    destroy: vi.fn(),
  };
  return { fields, elements: () => ({ create: () => fields, getElement: () => fields }) };
}
const show = () => render(<CardForm dark={false} due={null} onSaved={vi.fn()} onClose={vi.fn()} />);
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const save = () => screen.queryByRole("button", { name: WORDS.saveCard });

beforeEach(() => {
  vi.useFakeTimers();
  m.setup.mockResolvedValue({
    ok: true,
    clientSecret: "seti_made_up_secret",
    publishableKey: "pk_test_made_up",
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

async function againOpens() {
  expect(screen.getByRole("alert").textContent).toBe(WORDS.cardNotOpened);
  expect(save()).toBeNull();
  const good = stripe("ready");
  m.loadStripe.mockResolvedValue(good);
  fireEvent.click(screen.getByRole("button", { name: WORDS.tryAgain }));
  expect(screen.queryByRole("alert")).toBeNull();
  await wait(100);
  expect(good.fields.mount).toHaveBeenCalledTimes(1);
  expect(save()).toBeEnabled();
  // opened in time: the limit never speaks up afterwards
  await wait(20_000);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(save()).toBeEnabled();
}

it("Stripe's script fails, then loads on Try again", async () => {
  m.loadStripe.mockRejectedValue(new Error("Failed to load Stripe.js"));
  show();
  await wait(100);
  await againOpens();
});

it.each([
  ["Stripe's script", () => m.loadStripe.mockReturnValue(new Promise(() => {}))],
  ["our own answer", () => m.setup.mockReturnValueOnce(new Promise(() => {}))],
  ["Stripe's fields", () => m.loadStripe.mockResolvedValue(stripe(null))],
])("gives up after 15 seconds when %s never comes, and Try again opens it", async (_what, hang) => {
  hang();
  show();
  await wait(14_900);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(save()).toBeDisabled();
  await wait(100);
  await againOpens();
});

it("takes away fields that could not load, and Try again opens it", async () => {
  const broken = stripe("loaderror");
  m.loadStripe.mockResolvedValue(broken);
  show();
  await wait(100);
  expect(broken.fields.destroy).toHaveBeenCalled();
  await againOpens();
});

it("leaves no timer behind when it is closed while loading", async () => {
  m.loadStripe.mockReturnValue(new Promise(() => {}));
  const { unmount } = show();
  await wait(1_000);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

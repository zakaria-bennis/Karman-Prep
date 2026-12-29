import { beforeEach, expect, it, vi } from "vitest";

const { list } = vi.hoisted(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
  return { list: vi.fn() };
});
vi.mock("server-only", () => ({}));
vi.mock("stripe", () => ({
  default: class {
    prices = { list };
    static createFetchHttpClient = () => undefined;
  },
}));

import { getCheckoutPrice } from "./client";

const spec = (lookupKey: string) =>
  ({ lookupKey, amount: 95, intervalMonths: null }) as Parameters<typeof getCheckoutPrice>[0];
const price = {
  id: "price_1",
  unit_amount: 9500,
  currency: "usd",
  type: "one_time",
  recurring: null,
};

beforeEach(() => list.mockReset());

// on Cloudflare Workers a read that one request started may never finish for another
it("never waits for a price another request asked for", async () => {
  list.mockReturnValueOnce(new Promise(() => undefined)).mockResolvedValue({ data: [price] });
  void getCheckoutPrice(spec("stuck"));
  await expect(getCheckoutPrice(spec("stuck"))).resolves.toMatchObject({ id: "price_1" });
});

it("keeps a price once read, and never a failed read", async () => {
  list.mockRejectedValueOnce(new Error("Stripe is down")).mockResolvedValue({ data: [price] });
  await expect(getCheckoutPrice(spec("kept"))).rejects.toThrow("Stripe is down");
  await getCheckoutPrice(spec("kept"));
  await getCheckoutPrice(spec("kept"));
  expect(list).toHaveBeenCalledTimes(2);
});

import { beforeEach, expect, it, vi } from "vitest";

/**
 * The transfer's request options reach stripe-node as given: `maxNetworkRetries` is a per-request
 * option there (node_modules/stripe/cjs/utils.js OPTIONS_KEYS; it overrides the client's default
 * of 2), so a caller that retries on its own can make each try exactly one request.
 */
const sdk = vi.hoisted(() => ({ create: vi.fn(async (..._a: unknown[]) => ({ id: "tr_1" })) }));
vi.mock("stripe", () => {
  class Stripe {
    transfers = { create: sdk.create };
    static createFetchHttpClient = () => ({});
  }
  return { default: Stripe };
});

import { transferToConnectedAccount } from "./connect";

const input = {
  amount: 100,
  connectedAccountId: "acct_1",
  description: "test",
  idempotencyKey: "tutor-transfer-req-1",
};

beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
  sdk.create.mockClear();
});

it("passes maxNetworkRetries with the idempotency key in the request options", async () => {
  await transferToConnectedAccount({ ...input, maxNetworkRetries: 0 });
  expect(sdk.create.mock.calls[0][1]).toEqual({
    idempotencyKey: "tutor-transfer-req-1",
    maxNetworkRetries: 0,
  });
});

it("leaves the client's default alone when the caller says nothing", async () => {
  await transferToConnectedAccount(input);
  expect(sdk.create.mock.calls[0][1]).toEqual({ idempotencyKey: "tutor-transfer-req-1" });
});

import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const createAdminClient = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("past auth");
  })
);

vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: (request: Request) => Promise<Response>) =>
    handler,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient }));

import { POST } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
  createAdminClient.mockClear();
});

const request = (token?: string) =>
  new Request(
    "https://example.test/api/webhooks/fireflies-transcript" +
      (token === undefined ? "" : `?token=${encodeURIComponent(token)}`),
    { method: "POST", body: "{}" }
  );

describe("fireflies webhook token check", () => {
  it("rejects every request when no token is configured", async () => {
    vi.stubEnv("FIREFLIES_WEBHOOK_TOKEN", "");
    expect((await POST(request(""))).status).toBe(401);
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects a missing, shorter, longer or same-length wrong token", async () => {
    vi.stubEnv("FIREFLIES_WEBHOOK_TOKEN", "s3cret-token");
    for (const token of [
      undefined,
      "s3cret",
      "s3cret-token-extra",
      "s3cret-tokeN",
      "é3cret-toke",
    ]) {
      expect((await POST(request(token))).status).toBe(401);
    }
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("lets the right token through", async () => {
    vi.stubEnv("FIREFLIES_WEBHOOK_TOKEN", "s3cret-token");
    await expect(POST(request("s3cret-token"))).rejects.toThrow("past auth");
    expect(createAdminClient).toHaveBeenCalledOnce();
  });
});

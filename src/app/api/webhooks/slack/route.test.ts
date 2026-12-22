// The Slack webhook answers only requests Slack signed, its address check included.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: (request: Request) => Promise<Response>) =>
    handler,
}));

import { POST } from "./route";

const SECRET = "slack-signing-secret";
const check = { type: "url_verification", challenge: "abc123" };

function request(body: object, signed: boolean) {
  const raw = JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = "v0=" + createHmac("sha256", SECRET).update(`v0:${ts}:${raw}`).digest("hex");
  return new Request("https://example.test/api/webhooks/slack", {
    method: "POST",
    body: raw,
    headers: signed ? { "x-slack-request-timestamp": ts, "x-slack-signature": sig } : {},
  });
}

beforeEach(() => vi.stubEnv("SLACK_SIGNING_SECRET", SECRET));
afterEach(() => vi.unstubAllEnvs());

it("refuses an unsigned address check", async () => {
  expect((await POST(request(check, false))).status).toBe(401);
});

it("answers a signed address check with its challenge", async () => {
  const res = await POST(request(check, true));
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("abc123");
});

// The attendance webhook answers only requests Zoom signed, the URL validation included, so its
// answer can never be used to sign a forged event.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const keepVisit = vi.hoisted(() => vi.fn(async () => 1));

vi.mock("@/lib/observability/webhook", () => ({
  withWebhookInstrumentation: (_name: string, handler: (request: Request) => Promise<Response>) =>
    handler,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/attendance/record", () => ({
  readsEvent: (e: string) => e.startsWith("meeting."),
  keepVisit,
}));

import { POST } from "./route";

const SECRET = "zoom-secret-token";
const sign = (ts: string, body: string, secret = SECRET) =>
  "v0=" + createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex");
const nowTs = () => String(Math.floor(Date.now() / 1000));

function request(body: object, headers: Record<string, string> = {}) {
  return new Request("https://example.test/api/webhooks/zoom", {
    method: "POST",
    body: JSON.stringify(body),
    headers,
  });
}

function signed(body: object, ts = nowTs()) {
  const raw = JSON.stringify(body);
  return request(body, { "x-zm-request-timestamp": ts, "x-zm-signature": sign(ts, raw) });
}

beforeEach(() => vi.stubEnv("ZOOM_WEBHOOK_SECRET", SECRET));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const ended = { event: "meeting.ended", payload: { object: { id: "123" } } };

describe("zoom attendance webhook", () => {
  it("refuses an unsigned URL validation, so it cannot be made to sign a forged event", async () => {
    const forged = `v0:${nowTs()}:${JSON.stringify(ended)}`;
    const res = await POST(
      request({ event: "endpoint.url_validation", payload: { plainToken: forged } })
    );
    expect(res.status).toBe(401);
  });

  it("answers a signed URL validation with a plain token", async () => {
    const res = await POST(
      signed({ event: "endpoint.url_validation", payload: { plainToken: "abcDEF123_-x" } })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      plainToken: "abcDEF123_-x",
      encryptedToken: createHmac("sha256", SECRET).update("abcDEF123_-x").digest("hex"),
    });
  });

  it("refuses a signed validation whose token is not plain", async () => {
    const res = await POST(
      signed({ event: "endpoint.url_validation", payload: { plainToken: "v0:1:{}" } })
    );
    expect(res.status).toBe(400);
  });

  it("refuses an event with a wrong signature or one older than five minutes", async () => {
    const raw = JSON.stringify(ended);
    const ts = nowTs();
    const wrong = request(ended, {
      "x-zm-request-timestamp": ts,
      "x-zm-signature": sign(ts, raw, "another-secret"),
    });
    expect((await POST(wrong)).status).toBe(401);
    const old = String(Math.floor(Date.now() / 1000) - 10 * 60);
    expect((await POST(signed(ended, old))).status).toBe(401);
    expect(keepVisit).not.toHaveBeenCalled();
  });

  it("acts on a fresh, signed event", async () => {
    const res = await POST(signed(ended));
    expect(res.status).toBe(200);
    expect(keepVisit).toHaveBeenCalled();
  });

  it("asks Zoom to send it again when it was not kept", async () => {
    keepVisit.mockRejectedValueOnce(new Error("no database"));
    expect((await POST(signed(ended))).status).toBe(500);
  });
});

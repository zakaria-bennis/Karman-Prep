import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { answerWebhook, signatureOk, validationAnswer } from "./zoom-webhook";

const secret = "test-secret";
const sign = (ts: string, body: string) =>
  `v0=${createHmac("sha256", secret).update(`v0:${ts}:${body}`).digest("hex")}`;

describe("Zoom webhook checks", () => {
  it("answers Zoom's URL validation with the hashed token", () => {
    expect(validationAnswer("abc", secret)).toEqual({
      plainToken: "abc",
      encryptedToken: createHmac("sha256", secret).update("abc").digest("hex"),
    });
  });

  const now = 1_764_400_000_000;
  const ts = String(now / 1000);
  const body = '{"event":"recording.transcript_completed"}';

  it("accepts a correctly signed, fresh event", () => {
    expect(
      signatureOk({ secret, signature: sign(ts, body), timestamp: ts, body, nowMs: now })
    ).toBe(true);
  });

  it("refuses a wrong signature, a changed body, a missing header or an old event", () => {
    expect(signatureOk({ secret, signature: "v0=00", timestamp: ts, body, nowMs: now })).toBe(
      false
    );
    expect(
      signatureOk({
        secret,
        signature: sign(ts, body),
        timestamp: ts,
        body: body + " ",
        nowMs: now,
      })
    ).toBe(false);
    expect(signatureOk({ secret, signature: null, timestamp: ts, body, nowMs: now })).toBe(false);
    expect(
      signatureOk({
        secret,
        signature: sign(ts, body),
        timestamp: ts,
        body,
        nowMs: now + 6 * 60_000,
      })
    ).toBe(false);
  });
});

describe("answerWebhook", () => {
  const now = 1_764_400_000_000;
  const ts = String(now / 1000);
  const call = (body: string, signature: string | null = sign(ts, body)) =>
    answerWebhook({ secret, raw: body, signature, timestamp: ts, nowMs: now });

  it("refuses an unsigned URL validation, so it never hands out a signature", () => {
    const body = JSON.stringify({
      event: "endpoint.url_validation",
      payload: { plainToken: `v0:${ts}:{"event":"recording.transcript_completed"}` },
    });
    expect(call(body, null)).toEqual({ status: 401, body: { error: "Invalid signature" } });
  });

  it("answers a signed validation only for a short plain token", () => {
    const good = JSON.stringify({
      event: "endpoint.url_validation",
      payload: { plainToken: "qgg8vlvZRS6UYooatFL8Aw" },
    });
    expect(call(good)).toEqual({
      status: 200,
      body: validationAnswer("qgg8vlvZRS6UYooatFL8Aw", secret),
    });
    const forged = JSON.stringify({
      event: "endpoint.url_validation",
      payload: { plainToken: `v0:${ts}:{}` },
    });
    expect(call(forged).status).toBe(400);
  });

  it("takes only what it knows, in the shape Zoom sends it", () => {
    const plain = { status: 200, body: { received: true } };
    const event = (name: unknown, payload: unknown) =>
      call(JSON.stringify({ event: name, payload }));
    expect(event("app_deauthorized", { user_id: "z1" })).toEqual({ ...plain, removed: "z1" });
    expect(event("app_deauthorized", { user_id: { $ne: 1 } })).toEqual(plain);
    expect(event("recording.transcript_completed", { object: { host_id: 7 } })).toEqual(plain);
    expect(event("meeting.started", {})).toEqual(plain);
    for (const body of ["null", "[]", "7"]) expect(call(body)).toEqual(plain);
    expect(call("{").status).toBe(400);
  });

  it("hands back a ready transcript only from a signed event", () => {
    const body = JSON.stringify({
      event: "recording.transcript_completed",
      payload: { object: { host_id: "z1", start_time: "2026-11-28T16:00:00Z" } },
    });
    expect(call(body).transcript).toEqual({ hostId: "z1", startTime: "2026-11-28T16:00:00Z" });
    expect(call(body, "v0=00").transcript).toBeUndefined();
  });
});

import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signatureOk, validationAnswer } from "./zoom-webhook";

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

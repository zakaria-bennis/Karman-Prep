import { afterEach, describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({ n: 0 }));
vi.mock("./postStart", () => ({
  postStart: vi.fn(async () => ({ ok: true, value: { read: ++reads.n } })),
}));

vi.mock("./openActivity", () => ({ runOpened: vi.fn() }));
vi.mock("./useClerkWho", () => ({ useClerkWho: vi.fn() }));

import { forgetWarm } from "./warm";
import { dailyMix, forgetDailyMix, takeDailyMix } from "./dailyMix";

afterEach(() => forgetDailyMix());

describe("the Daily 10 read kept in the browser", () => {
  it("is reused for the same student", () => {
    const a = dailyMix("user_a");
    expect(dailyMix("user_a")).toBe(a);
    expect(takeDailyMix("user_a")).toBe(a);
  });

  it("is never handed to another student in the same tab", async () => {
    const a = dailyMix("user_a");
    const b = dailyMix("user_b");
    expect(b).not.toBe(a);
    expect(await b).not.toEqual(await a);
    // Start for B takes B's read, never A's
    const forB = takeDailyMix("user_b");
    expect(forB).toBe(b);
    // and A's was let go: A signing back in reads again
    expect(dailyMix("user_a")).not.toBe(a);
  });

  it("is not reused for Start after the student changed", () => {
    const a = dailyMix("user_a");
    expect(takeDailyMix("user_b")).not.toBe(a);
  });

  it("is read again after a play: one half done is never offered once it is finished", () => {
    const halfDone = dailyMix("user_a");
    forgetWarm();
    expect(takeDailyMix("user_a")).not.toBe(halfDone);
  });
});

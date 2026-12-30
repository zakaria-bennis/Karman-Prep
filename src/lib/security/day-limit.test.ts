// How much one key may do in a day: over the limit is refused, and a count that cannot be read is not.
import { beforeEach, describe, expect, it, vi } from "vitest";

const take = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: take }));

import { connectionRoomToday, roomToday } from "./day-limit";

beforeEach(() => {
  take.mockReset().mockResolvedValue({ ok: true });
  vi.stubEnv("CRON_SECRET", "test-secret");
});

describe("the day's room", () => {
  it("refuses only a key that is over its limit", async () => {
    expect(await roomToday("a", 3)).toBe(true);
    take.mockResolvedValue({ ok: false, why: "limit" });
    expect(await roomToday("a", 3)).toBe(false);
    take.mockResolvedValue({ ok: false, why: "error" });
    expect(await roomToday("a", 3)).toBe(true);
  });

  it("counts one network together, and never keeps its address", async () => {
    await connectionRoomToday("contact", "2001:db8:1:2::1", 3);
    await connectionRoomToday("contact", "2001:db8:1:2:ffff::9", 3);
    await connectionRoomToday("contact", "2001:db8:1:3::1", 3);
    const [one, two, other] = take.mock.calls.map((c) => c[0] as string);
    expect(one).toBe(two);
    expect(other).not.toBe(one);
    expect(one).not.toContain("2001");
  });

  it("does not count a visitor with no address", async () => {
    expect(await connectionRoomToday("contact", "unknown", 3)).toBe(true);
    expect(take).not.toHaveBeenCalled();
  });
});

// readAccount: "no account" only from a read that worked; a failed one is tried once more, then throws.
import { describe, expect, it, vi } from "vitest";
import { AccountReadError, readAccount } from "./account-read";

const down = { message: "TypeError: fetch failed" };

describe("readAccount", () => {
  it("the row, read once", async () => {
    const read = vi.fn(async () => ({ data: { id: "u-1" }, error: null }));
    expect(await readAccount(read, 0)).toEqual({ id: "u-1" });
    expect(read).toHaveBeenCalledOnce();
  });

  it("no row, from a read that worked, is no account: null, with no second try", async () => {
    const read = vi.fn(async () => ({ data: null, error: null }));
    expect(await readAccount(read, 0)).toBeNull();
    expect(read).toHaveBeenCalledOnce();
  });

  it("one failure is tried once more", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: down })
      .mockResolvedValueOnce({ data: { id: "u-1" }, error: null });
    expect(await readAccount(read, 0)).toEqual({ id: "u-1" });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("two failures throw: never read as no account", async () => {
    const read = vi.fn(async () => ({ data: null, error: down }));
    await expect(readAccount(read, 0)).rejects.toBeInstanceOf(AccountReadError);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("a read that throws counts as a failure, not as no account", async () => {
    const read = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(readAccount(read, 0)).rejects.toThrow("fetch failed");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("waits before the second try", async () => {
    vi.useFakeTimers();
    try {
      const read = vi
        .fn()
        .mockResolvedValueOnce({ data: null, error: down })
        .mockResolvedValueOnce({ data: null, error: null });
      const answer = readAccount(read, 250);
      await vi.advanceTimersByTimeAsync(249);
      expect(read).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(1);
      expect(await answer).toBeNull();
      expect(read).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

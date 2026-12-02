import { describe, expect, it, vi } from "vitest";
import { keepFor } from "./keep";

describe("keepFor", () => {
  it("finds once, then answers from memory until the time is up", async () => {
    let clock = 0;
    const keep = keepFor<string>(1000, () => clock);
    const find = vi.fn(async () => "question");
    expect(await keep.get("math:2026-12-01", find)).toBe("question");
    clock = 999;
    expect(await keep.get("math:2026-12-01", find)).toBe("question");
    expect(find).toHaveBeenCalledTimes(1);
    clock = 1000;
    await keep.get("math:2026-12-01", find);
    expect(find).toHaveBeenCalledTimes(2);
  });

  it("keeps each key apart", async () => {
    const keep = keepFor<string>(1000, () => 0);
    expect(await keep.get("reading:2026-12-01", async () => "r")).toBe("r");
    expect(await keep.get("math:2026-12-01", async () => "m")).toBe("m");
    expect(await keep.get("reading:2026-12-01", async () => "other")).toBe("r");
  });

  it("never keeps an empty answer or a failure", async () => {
    const keep = keepFor<string>(1000, () => 0);
    expect(await keep.get("k", async () => null)).toBeNull();
    await expect(
      keep.get("k", async () => {
        throw new Error("down");
      })
    ).rejects.toThrow("down");
    expect(await keep.get("k", async () => "found")).toBe("found");
  });
});

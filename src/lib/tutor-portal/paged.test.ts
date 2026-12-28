import { describe, expect, it } from "vitest";
import { allPages, chunks, dayIn, needed, PAGE } from "./paged";

describe("allPages", () => {
  const table = Array.from({ length: 2350 }, (_, i) => i);
  const read = (from: number, to: number) =>
    Promise.resolve({ data: table.slice(from, to + 1), error: null });

  it("reads past the 1,000-row cap, a page at a time", async () => {
    const calls: number[] = [];
    const got = await allPages<number>((from, to) => (calls.push(from), read(from, to)));
    expect(got).toHaveLength(2350);
    expect(calls).toEqual([0, PAGE, 2 * PAGE]);
  });

  it("asks again when a read fails once, so the list is whole", async () => {
    let failed = false;
    const got = await allPages<number>((from, to) => {
      if (from === PAGE && !failed) {
        failed = true;
        return Promise.reject(new Error("timeout"));
      }
      return read(from, to);
    });
    expect(got).toHaveLength(2350);
  });

  it("stops at a read that fails twice, keeping what came before", async () => {
    const got = await allPages<number>((from, to) =>
      from === 0 ? read(from, to) : Promise.resolve({ data: null, error: { message: "x" } })
    );
    expect(got).toHaveLength(PAGE);
  });

  it("throws there instead when the whole list is needed", async () => {
    const got = allPages<number>(
      (from, to) =>
        from === 0 ? read(from, to) : Promise.resolve({ data: null, error: { message: "x" } }),
      { strict: true }
    );
    await expect(got).rejects.toThrow();
  });
});

describe("needed", () => {
  it("asks once more when a read fails, and throws when it fails again", async () => {
    let left = 1;
    const read = () =>
      Promise.resolve(
        left-- > 0 ? { data: null, error: { message: "x" } } : { data: [1], error: null }
      );
    expect(await needed(read)).toEqual([1]);
    left = 2;
    await expect(needed(read)).rejects.toEqual({ message: "x" });
  });
});

describe("chunks and dayIn", () => {
  it("splits ids into short reads", () => {
    expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("keeps each read's address well under the 8 KB the database takes", () => {
    const ids = Array.from({ length: 504 }, () => "11111111-1111-4111-8111-111111111111");
    const parts = chunks(ids);
    expect(parts.flat()).toHaveLength(504);
    for (const part of parts) expect(part.join(",").length).toBeLessThan(4000);
  });

  it("gives today in the tutor's time zone, not London's", () => {
    // 2026-11-30 at 01:00 UTC is still the 29th in Chicago
    const ms = Date.parse("2026-11-30T01:00:00Z");
    expect(dayIn("America/Chicago", ms)).toBe("2026-11-29");
    expect(dayIn("Europe/London", ms)).toBe("2026-11-30");
  });
});

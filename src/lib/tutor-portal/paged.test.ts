import { describe, expect, it } from "vitest";
import { allPages, chunks, dayIn, PAGE } from "./paged";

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

  it("stops at a failed read, keeping what came before", async () => {
    const got = await allPages<number>((from, to) =>
      from === 0 ? read(from, to) : Promise.resolve({ data: null, error: { message: "x" } })
    );
    expect(got).toHaveLength(PAGE);
  });
});

describe("chunks and dayIn", () => {
  it("splits ids into short reads", () => {
    expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("gives today in the tutor's time zone, not London's", () => {
    // 2026-11-30 at 01:00 UTC is still the 29th in Chicago
    const ms = Date.parse("2026-11-30T01:00:00Z");
    expect(dayIn("America/Chicago", ms)).toBe("2026-11-29");
    expect(dayIn("Europe/London", ms)).toBe("2026-11-30");
  });
});

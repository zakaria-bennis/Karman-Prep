import { describe, expect, it } from "vitest";
import { PAGE, ReadFailed, readAll, readAllCounted } from "./read-all";

/** A table of n rows served the way Supabase does: at most PAGE rows per read. */
function table(n: number, failAt?: number) {
  const calls: Array<[number, number]> = [];
  const page = (from: number, to: number) => {
    calls.push([from, to]);
    if (failAt !== undefined && from >= failAt)
      return Promise.resolve({ data: null, error: { message: "boom" } });
    const rows = Array.from(
      { length: Math.max(0, Math.min(n, to + 1) - from) },
      (_, i) => from + i
    );
    return Promise.resolve({ data: rows.slice(0, PAGE), error: null });
  };
  return { page, calls };
}

describe("readAll", () => {
  it("reads past 1,000 rows, page by page, until a short page", async () => {
    const t = table(2345);
    const rows = await readAll(t.page);
    expect(rows).toHaveLength(2345);
    expect(new Set(rows).size).toBe(2345);
    expect(t.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });
  it("asks once more after exactly a full page, and stops on the empty one", async () => {
    const t = table(1000);
    expect(await readAll(t.page)).toHaveLength(1000);
    expect(t.calls).toHaveLength(2);
  });
  it("throws when a page fails, so a failed read never reads as no rows", async () => {
    await expect(readAll(table(2000, 1000).page)).rejects.toBeInstanceOf(ReadFailed);
    await expect(readAll(table(10, 0).page)).rejects.toBeInstanceOf(ReadFailed);
  });
});

describe("readAllCounted", () => {
  it("counts once, then reads every page side by side, in order", async () => {
    const t = table(2345);
    const rows = await readAllCounted(() => Promise.resolve({ count: 2345, error: null }), t.page);
    expect(rows).toEqual(Array.from({ length: 2345 }, (_, i) => i));
    expect(t.calls).toHaveLength(3);
  });
  it("never hands back a partial list: a failed page or too many rows throws", async () => {
    await expect(
      readAllCounted(() => Promise.resolve({ count: 2345, error: null }), table(2345, 1000).page)
    ).rejects.toBeInstanceOf(ReadFailed);
    await expect(
      readAllCounted(() => Promise.resolve({ count: 10, error: null }), table(10).page, { max: 5 })
    ).rejects.toBeInstanceOf(ReadFailed);
  });
});

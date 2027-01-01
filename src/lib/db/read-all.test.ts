import { describe, expect, it } from "vitest";
import { PAGE, ReadFailed, readAll, readAllCounted, readAllOf, readByIds } from "./read-all";

/** A table of n rows served the way Supabase does: at most PAGE rows per read. */
function table(n: number, failAt?: number) {
  const calls: Array<[number, number]> = [];
  const page = (from: number, to: number, count?: object) => {
    calls.push([from, to]);
    if (failAt !== undefined && from >= failAt)
      return Promise.resolve({ data: null, error: { message: "boom" } });
    const rows = Array.from(
      { length: Math.max(0, Math.min(n, to + 1) - from) },
      (_, i) => from + i
    );
    return Promise.resolve({
      data: rows.slice(0, PAGE),
      error: null,
      ...(count ? { count: n } : {}),
    });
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
  it("counts with the first page, then reads the others side by side, in order", async () => {
    const t = table(2345);
    const rows = await readAllCounted(t.page);
    expect(rows).toEqual(Array.from({ length: 2345 }, (_, i) => i));
    expect(t.calls).toHaveLength(3);
  });
  it("is one read up to a full page", async () => {
    for (const n of [0, 12, 1000]) {
      const t = table(n);
      expect(await readAllCounted(t.page)).toHaveLength(n);
      expect(t.calls).toHaveLength(1);
    }
  });
  it("never hands back a partial list: a failed page, too many rows or no count throws", async () => {
    await expect(readAllCounted(table(2345, 1000).page)).rejects.toBeInstanceOf(ReadFailed);
    await expect(readAllCounted(table(10).page, { max: 5 })).rejects.toBeInstanceOf(ReadFailed);
    await expect(readAllCounted((from, to) => table(2345).page(from, to))).rejects.toBeInstanceOf(
      ReadFailed
    );
  });
});

describe("readByIds", () => {
  const ids = Array.from({ length: 1250 }, (_, i) => `id${i}`);
  it("asks for 100 ids at a time, a few reads side by side, and keeps the order", async () => {
    const sizes: number[] = [];
    let now = 0;
    let most = 0;
    const rows = await readByIds(ids, async (part) => {
      sizes.push(part.length);
      most = Math.max(most, ++now);
      await Promise.resolve();
      now -= 1;
      return part;
    });
    expect(rows).toEqual(ids);
    expect(Math.max(...sizes)).toBe(100);
    expect(most).toBe(6);
  });
  it("fails when one part fails, and asks nothing for nobody", async () => {
    await expect(
      readByIds(ids, async (part) => {
        if (part.includes("id150")) throw new ReadFailed("boom");
        return part;
      })
    ).rejects.toThrow("boom");
    expect(await readByIds([], () => Promise.reject(new Error("asked")))).toEqual([]);
  });
});

describe("readAllOf", () => {
  const people = Array.from({ length: 95 }, (_, i) => `p${i}`);
  /** Each person has 30 rows. */
  const serve = (failFor?: string) => {
    const asked: string[][] = [];
    const page = (some: string[], from: number, to: number, count?: object) => {
      if (!from) asked.push(some);
      if (failFor && some.includes(failFor))
        return Promise.resolve({ data: null, error: { message: "boom" } });
      const rows = some.flatMap((who) => Array.from({ length: 30 }, (_, i) => `${who}:${i}`));
      return Promise.resolve({
        data: rows.slice(from, Math.min(to + 1, from + PAGE)),
        error: null,
        ...(count ? { count: rows.length } : {}),
      });
    };
    return { page, asked };
  };
  it("names a few dozen at a time, and brings everyone's rows, past 1,000 in a part, each once", async () => {
    const { page, asked } = serve();
    const rows = await readAllOf(people, page, { each: 40 });
    expect(asked.map((some) => some.length)).toEqual([40, 40, 15]);
    expect(asked.flat()).toEqual(people);
    expect(rows).toHaveLength(95 * 30);
    expect(new Set(rows).size).toBe(95 * 30);
  });
  it("is no read at all for nobody", async () => {
    const { page, asked } = serve();
    expect(await readAllOf([], page)).toEqual([]);
    expect(asked).toEqual([]);
  });
  it("throws when any part fails, never a list with somebody missing", async () => {
    await expect(readAllOf(people, serve("p60").page)).rejects.toBeInstanceOf(ReadFailed);
  });
});

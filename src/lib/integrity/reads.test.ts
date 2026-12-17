import { describe, expect, it } from "vitest";
import { pages, ReadFailed, rows } from "./reads";

const answer = (data: unknown, error: unknown = null) => Promise.resolve({ data, error });

describe("reads that fail closed", () => {
  it("hands back a short read whole", async () => {
    expect(await rows(answer([1, 2]), "x")).toEqual([1, 2]);
  });

  it("stops on an error, a throw, no list, or a read cut at 1,000", async () => {
    await expect(rows(answer(null, { message: "down" }), "x")).rejects.toBeInstanceOf(ReadFailed);
    await expect(rows(Promise.reject(new Error("offline")), "x")).rejects.toBeInstanceOf(
      ReadFailed
    );
    await expect(rows(answer({}), "x")).rejects.toBeInstanceOf(ReadFailed);
    await expect(rows(answer(Array(1000).fill(0)), "x")).rejects.toBeInstanceOf(ReadFailed);
  });

  it("pages to the end, and stops if any page fails or there is too much", async () => {
    const list = Array.from({ length: 2500 }, (_, i) => i);
    const page = (from: number, to: number) => answer(list.slice(from, to + 1));
    expect(await pages(page, "x")).toEqual(list);
    const second = (from: number, to: number) =>
      from > 0 ? answer(null, { message: "down" }) : page(from, to);
    await expect(pages(second, "x")).rejects.toBeInstanceOf(ReadFailed);
    await expect(pages(page, "x", 2000)).rejects.toBeInstanceOf(ReadFailed);
  });
});

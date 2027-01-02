import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { shapes, type Shape } from "./files";
import { PANE } from "./way";

const read = (name: string) =>
  new Uint8Array(inflateSync(readFileSync(`public/valley/village/${name}.bin`)));
const files = { far: shapes(read("far")), in: shapes(read("in")), up: shapes(read("up")) };

/** The longest side of any face. */
function longest({ position: p, index }: Shape): number {
  let most = 0;
  for (let i = 0; i < index.length; i += 3)
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 0],
    ])
      most = Math.max(
        most,
        Math.hypot(...[0, 1, 2].map((k) => p[index[i + a] * 3 + k] - p[index[i + b] * 3 + k]))
      );
  return most;
}

describe("the village's files", () => {
  it("hold every mesh the page asks for, each face made of points that exist", () => {
    expect(files.far).toHaveLength(4);
    for (const list of [files.in, files.up]) {
      expect(list).toHaveLength(5);
      for (const s of list) {
        const count = s.position.length / 3;
        expect(s.index.length % 3).toBe(0);
        expect(s.index.length).toBeGreaterThan(0);
        for (const i of s.index) if (i >= count) throw new Error("a face without a point");
      }
    }
  });

  it("keep the cabin's faces small, so no number was read out of place", () => {
    for (const list of [files.in, files.up])
      for (const s of [list[0], list[1]]) expect(longest(s)).toBeLessThan(8);
  });

  it("keep the furnished room inside the cabin's walls", () => {
    const { position: p } = files.in[1];
    for (let i = 0; i < p.length; i += 3) {
      expect(Math.abs(p[i])).toBeLessThan(3.4);
      expect(p[i + 2]).toBeLessThan(0.1);
      expect(p[i + 2]).toBeGreaterThan(-5.5);
    }
  });

  it("have a pane of glass where the way in goes through", () => {
    const { position: p, index } = files.in[2];
    const through = Array.from({ length: index.length / 6 }, (_, q) => {
      const at = Array.from(index.slice(q * 6, q * 6 + 6), (i) => [
        p[i * 3],
        p[i * 3 + 1],
        p[i * 3 + 2],
      ]);
      const inside = (k: number) =>
        Math.min(...at.map((c) => c[k])) < PANE[k] - 0.2 &&
        Math.max(...at.map((c) => c[k])) > PANE[k] + 0.2;
      return Math.abs(at[0][0] - PANE[0]) < 0.1 && inside(1) && inside(2);
    });
    expect(through.filter(Boolean)).toHaveLength(1);
  });

  it("stay small enough for a phone", () => {
    const size = (name: string) => readFileSync(`public/valley/village/${name}.bin`).length;
    expect(size("far")).toBeLessThan(90_000);
    expect(size("in")).toBeLessThan(1_300_000);
    expect(size("up")).toBeLessThan(1_000_000);
  });

  it("refuse a file cut short", () => {
    expect(() => shapes(read("far").slice(0, 4000))).toThrow("village");
  });
});

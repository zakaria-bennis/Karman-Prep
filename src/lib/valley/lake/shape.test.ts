import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { gridHeights, heightAt, look, type Heights } from "../land";
import { LEVEL } from "../shader";
import { PIECES } from "./lake";
import {
  WORD_AT,
  breakOff,
  footOfWord,
  inside,
  makeIce,
  spotAt,
  type Ice,
  type Spot,
} from "./shape";
// The lake is worked out from the valley's own land, for each place a page's footer may lie: below the resting
// place (every page but home) and below the end of the home page's flight.

const PLACES = [
  ["every page but home", 0],
  ["home", 0.9],
] as const;

let heights: Heights;
beforeAll(() => {
  heights = gridHeights(new Uint8Array(inflateSync(readFileSync("public/valley/height.bin"))));
});

for (const [name, p] of PLACES)
  describe(`the lake under ${name}`, () => {
    let spot: Spot;
    let ice: Ice;
    beforeAll(async () => {
      spot = spotAt(look(heights, p, 0, [0, 0]).eye[1]);
      ice = await makeIce(heights, spot, 384, () => {});
    });
    const wet = (x: number, z: number) => heightAt(heights, x, -z) < LEVEL && ice.at(x, z) < 0;

    it("keeps open water under the whole word", () => {
      for (let x = -1.6; x <= 1.6; x += 0.1)
        for (const z of [-0.25, 0, 0.25]) expect(wet(spot.x + x, spot.z - WORD_AT + z)).toBe(true);
    });

    it("freezes along both banks and nowhere in the middle", () => {
      let banks = 0;
      for (let d = 3.5; d < 12; d += 0.25) {
        const z = spot.z - d;
        /* from the middle outward, each way: open water first, and ice before the land */
        for (const way of [-1, 1]) {
          expect(wet(spot.x, z)).toBe(true);
          let x = spot.x;
          while (Math.abs(x - spot.x) < 7 && wet(x, z)) x += way * 0.03;
          if (heightAt(heights, x, -z) < LEVEL) banks++;
        }
      }
      expect(banks).toBeGreaterThan(50);
    });

    it("breaks plates off the shelf, all of them afloat, apart from each other and clear of the word", async () => {
      for (const much of [PIECES.small, PIECES.large]) {
        const pieces = await breakOff(ice, heights, spot, much, () => {});
        for (const p of pieces) {
          for (const [x, z] of p.outline) expect(wet(p.x + x, p.z + z)).toBe(true);
          expect(spot.z - p.z).toBeGreaterThan(much.near);
          const inWord = Math.abs(p.z - (spot.z - WORD_AT)) < 0.2 && Math.abs(p.x - spot.x) < 1.6;
          expect(inWord).toBe(false);
        }
        /* as on a real lake: a few large plates, and far more small ones */
        const large = pieces.filter((p) => p.r > 0.09).length;
        const small = pieces.filter((p) => p.r < 0.05).length;
        expect(large).toBeGreaterThan(3);
        expect(small).toBeGreaterThan(large);
        /* no corner of one lies inside another */
        for (const a of pieces)
          for (const b of pieces)
            if (a !== b)
              for (const [x, z] of a.outline)
                expect(inside(b.outline, a.x + x - b.x, a.z + z - b.z)).toBe(false);
      }
    });
  });

it("knows where the word's foot stands on the screen", () => {
  // measured on the drawn pages, 1440x900 and 390x844 (2026-12-24)
  expect(footOfWord(44)).toBeCloseTo(0.743, 2);
  expect(footOfWord(58)).toBeCloseTo(0.677, 2);
});

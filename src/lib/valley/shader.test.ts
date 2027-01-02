import { describe, expect, it } from "vitest";
import { iceFrag, pieceFrag } from "./lake/paint";
import { landFrag } from "./shader";
import { groundFrag, thingFrag } from "./village/paint";

/** A phone asks for fewer steps than a laptop, and a graphics card refuses a number like "2.5." outright: the page then
 *  shows only the photograph, and says nothing. */
describe("the land's paint", () => {
  for (const paint of [landFrag, iceFrag, pieceFrag, thingFrag, groundFrag])
    it(`${paint.name} writes whole numbers, whatever the steps`, () => {
      for (const steps of [5, 6, 8, 10, 12, 16])
        expect(paint(steps)).not.toMatch(/\d\.\d+\.|undefined|NaN/);
    });
});

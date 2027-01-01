import { expect, it } from "vitest";
import { placeLabels } from "./planeLabels";

it("a label keeps clear of a straight line that is only two points", () => {
  const line: [number, number][] = [
    [20, 100],
    [180, 100],
  ];
  const [{ at }] = placeLabels([{ k: 0, text: "(4, 4)", dot: [100, 100] }], {
    strokes: [{ k: 1, ps: line }],
    dots: [[100, 100]],
    words: [],
    axes: { x: -50, y: -50 },
    edge: [0, 0, 200, 200],
  });
  // the line runs level through the dot: the words stand over it or under it
  expect(Math.abs(at[1] - 100)).toBeGreaterThan(6);
});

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

it("says when no clear spot was left for a line's words", () => {
  const across: [number, number][] = [
    [0, 20],
    [60, 20],
  ];
  const at = (edge: [number, number, number, number]) =>
    placeLabels([{ k: 0, text: "y = (x - 1)(x - 5)", along: across }], {
      strokes: [
        { k: 0, ps: across },
        {
          k: 1,
          ps: [
            [30, 0],
            [30, 200],
          ],
        },
      ],
      dots: [],
      words: [],
      axes: { x: -50, y: -50 },
      edge,
    })[0].crossed;
  // a second line down the middle of a narrow picture: the words have to cross it
  expect(at([0, 0, 140, 200])).toBe(true);
});

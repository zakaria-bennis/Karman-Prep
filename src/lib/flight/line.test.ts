import { expect, it } from "vitest";
import { Line } from "./line";

/** A card that finishes pictures when it is told to. */
function card() {
  const done = new Set<object>();
  const marks: object[] = [];
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    SYNC_STATUS: 2,
    SIGNALED: 3,
    fenceSync: () => {
      const mark = {};
      marks.push(mark);
      return mark;
    },
    getSyncParameter: (mark: object) => (done.has(mark) ? 3 : 4),
    deleteSync: () => {},
  };
  return {
    line: new Line(gl as unknown as WebGL2RenderingContext),
    finish: (i: number) => done.add(marks[i]),
  };
}

it("lets one picture be drawn and one wait, and no more until the card has finished one", () => {
  const { line, finish } = card();
  expect(line.full(0)).toBe(false);
  line.add(0);
  expect(line.full(16)).toBe(false);
  line.add(16);
  expect(line.full(32)).toBe(true);
  finish(0);
  expect(line.full(40)).toBe(false);
});

it("does not stand still for a card that never answers", () => {
  const { line } = card();
  line.add(0);
  line.add(16);
  expect(line.full(100)).toBe(true);
  expect(line.full(500)).toBe(false);
});

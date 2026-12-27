// @vitest-environment jsdom
import { expect, it } from "vitest";
import { apart } from "./MarkLayer";

const name = (key: string, text: string, left: number, top = 100) => ({
  key,
  text,
  left,
  top,
  bad: false,
});

it("two names on one line never run into each other", () => {
  // beside each other, the second moves right a little
  const [a, b] = apart([name("blank", "singular", 100), name("who", "singular", 135)], 290);
  expect([a.left, b.left, b.foot]).toEqual([100, 162, undefined]);
  // at the edge there is no room, so the second goes under its word
  const far = apart([name("v", "main verb", 220), name("blank", "chosen action", 265)], 290);
  expect(far.map((n) => n.foot)).toEqual([undefined, true]);
  // on different lines nothing moves
  expect(apart([name("a", "singular", 100), name("b", "singular", 100, 140)], 290)[1].left).toBe(
    100
  );
});

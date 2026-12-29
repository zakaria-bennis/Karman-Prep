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

it("a name under its word never lies on another name", () => {
  const top = [name("v", "main verb", 220), name("blank", "chosen action", 265)];
  // the next line's name stands where the moved one would go
  const next = apart([...top, name("s", "singular", 230, 136)], 290);
  expect(next.map((n) => n.key)).toEqual(["v", "s"]);
  // two names moved to the same place: the first stays
  const three = apart([...top, name("w", "does the action", 268)], 290);
  expect(three.map((n) => [n.key, n.foot])).toEqual([
    ["v", undefined],
    ["blank", true],
  ]);
  // a next line whose name stands elsewhere takes nothing away
  expect(apart([...top, name("s", "singular", 20, 136)], 290)).toHaveLength(3);
});

import { describe, expect, it } from "vitest";
import { NONE, merged, partsDone, startAt, stateOf, stepsOf } from "./place";
import type { Part, Step } from "./steps";

const step = { do: "choose", say: "s", why: "w", options: ["a", "b"], right: 0, no: [null, "n"] };
const part = (id: string, n: number): Part => ({
  id,
  title: id,
  steps: Array.from({ length: n }, () => step as Step),
});
const parts = [part("one", 2), part("two", 3), part("three", 1)];

describe("where a student is in a lesson", () => {
  it("opens where they left", () => {
    expect(startAt(parts, { ...NONE, place: "two:1" }, [])).toBe(3);
  });

  it("opens at the part when the step is gone, and past a part that is gone", () => {
    expect(startAt(parts, { ...NONE, place: "two:9" }, [])).toBe(2);
    expect(startAt(parts, { ...NONE, place: "gone:1" }, ["one"])).toBe(2);
  });

  it("starts after the rules already done in another lesson, and from the start when all are done", () => {
    expect(startAt(parts, NONE, ["one"])).toBe(2);
    expect(startAt(parts, NONE, ["one", "two", "three"])).toBe(0);
    expect(startAt(parts, { ...NONE, done: true }, ["one"])).toBe(0);
    expect(startAt(parts, NONE, [])).toBe(0);
  });

  it("numbers every step in order", () => {
    expect(stepsOf(parts).map((x) => `${x.part.id}:${x.s}`)).toEqual([
      "one:0",
      "one:1",
      "two:0",
      "two:1",
      "two:2",
      "three:0",
    ]);
  });

  it("joins the account's copy and the browser's: the later place, every part, done for good", () => {
    const account = { a: { place: "one:1", parts: ["one"], done: true, at: 10 } };
    const here = {
      a: { place: "two:0", parts: ["two"], done: false, at: 20 },
      b: { place: null, parts: [], done: false, at: 5 },
    };
    const both = merged(account, here);
    expect(both.a).toEqual({ place: "two:0", parts: ["one", "two"], done: true, at: 20 });
    expect(merged(here, account).a.place).toBe("two:0");
    expect(both.b).toEqual(here.b);
    expect(partsDone(both)).toEqual(["one", "two"]);
  });

  it("knows a new lesson, one under way, and one whose rules were all done elsewhere", () => {
    const lesson = { id: "a", parts };
    expect(stateOf(lesson, {})).toBe("new");
    expect(stateOf(lesson, { b: { ...NONE, parts: ["one"] } })).toBe("going");
    expect(stateOf(lesson, { a: { ...NONE, place: "one:1" } })).toBe("going");
    expect(stateOf(lesson, { b: { ...NONE, parts: ["one", "two", "three"] } })).toBe("done");
    expect(stateOf(lesson, { a: { ...NONE, done: true } })).toBe("done");
  });
});

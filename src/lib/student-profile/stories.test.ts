// What most likely happened on one question, and what a wrong typed answer looks like.
import { describe, expect, it } from "vitest";
import type { PlanAnswer } from "./evidence";
import { squeezedIn, STORIES, storiesOf, type Before } from "./stories";
import { typedMistake } from "./typed";

const a = (over: Partial<PlanAnswer> = {}): PlanAnswer => ({
  skillId: "m-circles",
  day: "2026-12-22",
  difficulty: 4,
  ok: true,
  seconds: 70,
  expected: 80,
  ...over,
});
const usual: Before = { knows: 0.6, pace: 1, quickRight: 0.3, squeezed: false };
const told = (over: Partial<PlanAnswer>, before: Partial<Before> = {}) =>
  storiesOf(a(over), { ...usual, ...before });
const most = (s: ReturnType<typeof told>) => STORIES.reduce((x, y) => (s[y] > s[x] ? y : x));
const picks = (...list: [string, number][]) => ({
  firstMs: list[0][1],
  picks: list.map(([choice, at]) => ({ choice, at })),
  crossed: [] as string[],
});

describe("the stories of one answer", () => {
  it("always add up to one", () => {
    for (const ok of [true, false])
      for (const seconds of [1, 20, 70, 300])
        for (const typed of [true, false]) {
          const s = told({ ok, seconds, typed });
          expect(STORIES.reduce((n, k) => n + s[k], 0)).toBeCloseTo(1);
        }
  });
  it("calls steady and right known, and too quick to read a guess, right or wrong", () => {
    expect(most(told({}))).toBe("knew");
    expect(most(told({ seconds: 5 }))).toBe("guessed");
    expect(most(told({ seconds: 5, ok: false }))).toBe("guessed");
  });
  it("believes a fast student whose fast answers are right", () => {
    expect(most(told({ seconds: 14 }, { quickRight: 0.92, knows: 0.9, pace: 0.4 }))).toBe("knew");
  });
  it("takes a right typed answer as knowledge more than a right pick from four", () => {
    const slow = { seconds: 200 };
    expect(told({ ...slow, typed: true }, { knows: 0.3 }).knew).toBeGreaterThan(
      told(slow, { knows: 0.3 }).knew
    );
  });
  it("sees taps through the choices, and a long wait with one sudden pick", () => {
    const wild = picks(["A", 9000], ["B", 10_000], ["D", 11_000]);
    expect(most(told({ ok: false, seconds: 12, path: wild }))).toBe("guessed");
    const waited = { ok: false, seconds: 200 };
    expect(told({ ...waited, path: picks(["A", 199_000]) }).guessed).toBeGreaterThan(
      2 * told(waited).guessed
    );
  });
  it("reads a crossed-out right answer as not knowing, and crossed-out wrong ones as narrowing", () => {
    const base = { ok: false, seconds: 90, key: "A" };
    const out = (crossed: string[]) =>
      told({ ...base, path: { ...picks(["B", 80_000]), crossed } });
    expect(most(out(["A"]))).toBe("lost");
    expect(out(["C", "D"]).narrowed).toBeGreaterThan(2 * out([]).narrowed);
  });
  it("calls a miss on something they nearly always get a slip", () => {
    const miss = { ok: false, typed: true, mistake: "sign" } as const;
    expect(most(told(miss, { knows: 0.95 }))).toBe("slip");
  });
});

describe("the clock running out", () => {
  const sat = (tail: Partial<PlanAnswer>[], timed = true, rest = 60) =>
    Array.from({ length: 27 }, (_, place) =>
      a({
        seconds: rest,
        ...(tail[place - (27 - tail.length)] ?? {}),
        sitting: { id: "s", place, of: 27, timed },
      })
    );
  const rush = [{ seconds: 5 }, { seconds: 4 }, { blank: true, seconds: 0 }];
  it("is three or more very quick or blank answers at the end of a timed sitting", () => {
    expect(squeezedIn(sat(rush)).size).toBe(3);
    expect(squeezedIn(sat(rush.slice(1))).size).toBe(0);
    expect(squeezedIn(sat(rush, false)).size).toBe(0);
  });
  it("is not a whole sitting clicked through", () => {
    expect(squeezedIn(sat([], true, 4)).size).toBe(0);
  });
  it("explains a blank, and a blank with time left is not the clock", () => {
    expect(told({ blank: true, ok: false }, { squeezed: true })["no-time"]).toBe(0.9);
    expect(told({ blank: true, ok: false }).lost).toBeGreaterThan(0.9);
  });
});

it("names what a wrong typed answer looks like", () => {
  const is = (given: string, key: string, quick = false) => typedMistake(given, [key], quick);
  expect(is("-12", "12")).toBe("sign");
  expect(is("3/2", "2/3")).toBe("flipped");
  expect(is("24", "12")).toBe("double");
  expect(is("11", "12")).toBe("off-by-one");
  expect(is("45", "0.45")).toBe("decimal");
  expect(is("3.3", "10/3")).toBe("rounded");
  expect(is("1", "2", true)).toBe("stab");
  expect(is("1", "2")).toBe("double");
  expect(is("87", "12")).toBeUndefined();
  expect(is("", "12")).toBeUndefined();
});

// When the word comes up out of the footer's lake (rise.ts), however the page is scrolled (founder, 2026-12-31: it "would
// appear before the animation", and was "very choppy").
import { expect, it } from "vitest";
import { RISEN, Rise } from "./rise";

/** Where the foot of the word is once the page has scrolled to its end, in screens. */
const WORD = 0.743;
const LETTERS = 6;

/** Scrolls by `left` (screens left below, at each second), one picture every `ms`. */
function scroll(left: (t: number) => number, seconds: number, ms = 1000 / 60) {
  const rise = new Rise();
  const film: { t: number; foot: number; heights: number[]; light: number }[] = [];
  for (let t = 0; t <= seconds; t += ms / 1000) {
    const foot = WORD + left(t);
    rise.step(ms / 1000, foot, true);
    const heights = Array.from({ length: LETTERS }, (_, i) =>
      /* below 0 it is only deeper in the water */
      Math.max(0, rise.height(rise.letter(i)))
    );
    film.push({ t, foot, heights, light: rise.light });
  }
  return film;
}
/** The word is somewhere on the screen. */
const seen = (p: { foot: number }) => p.foot < 1;
const biggestStep = (film: ReturnType<typeof scroll>) =>
  Math.max(
    ...film.slice(1).flatMap((p, n) => p.heights.map((h, i) => Math.abs(h - film[n].heights[i])))
  );

it.each([
  ["at once", () => 0],
  ["fast", (t: number) => Math.max(0, 6 - t * 9)],
  ["slowly", (t: number) => Math.max(0, 1.3 - t * 0.12)],
  ["very slowly", (t: number) => Math.max(0, 1.3 - t * 0.05)],
])("is under the water when its place comes into view, scrolled %s", (_, left) => {
  const film = scroll(left, 30);
  const first = film.find(seen)!;
  expect(Math.max(...first.heights)).toBeLessThan(0.1);
  expect(first.light).toBe(0);
  /* and stands at the end */
  for (const h of film.at(-1)!.heights) expect(h).toBeCloseTo(1, 5);
  expect(film.at(-1)!.light).toBeCloseTo(1, 5);
});

it("never leaps, even when pictures come late", () => {
  expect(biggestStep(scroll(() => 0, 4))).toBeLessThan(0.04);
  const slow = biggestStep(scroll(() => 0, 12, 50));
  expect(biggestStep(scroll(() => 0, 30, 400))).toBeCloseTo(slow, 1);
});

it("goes on to its end when the page stops and goes while it is in sight", () => {
  /* up and down across the place where it begins, five times */
  const film = scroll((t) => 0.2 + 0.14 * Math.sin(t * 5), 6);
  const from = film.findIndex((p) => p.heights[0] > 0.001);
  for (let n = from + 1; n < film.length; n++)
    expect(film[n].light).toBeGreaterThanOrEqual(film[n - 1].light - 1e-9);
  for (const h of film.at(-1)!.heights) expect(h).toBeCloseTo(1, 5);
});

it("starts from nothing after its place has left the screen, and never turns round half way", () => {
  /* down, away for a moment, and straight back */
  const film = scroll((t) => (t > 1.2 && t < 1.35 ? 1.5 : 0), 6);
  expect(biggestStep(film)).toBeLessThan(0.17);
  const back = film.filter((p) => p.t > 1.35);
  const bottom = back.findIndex((p) => Math.max(...p.heights) < 0.001);
  expect(bottom).toBeGreaterThan(0);
  for (const h of film.at(-1)!.heights) expect(h).toBeCloseTo(1, 5);
});

it("waits for the camera", () => {
  const rise = new Rise();
  for (let n = 0; n < 60; n++) rise.step(1 / 60, WORD, false);
  expect(rise.moving).toBe(false);
  expect(rise.letter(0)).toBe(0);
});

it("a picture taken of the page changes nothing", () => {
  const rise = new Rise();
  for (let n = 0; n < 30; n++) rise.step(1 / 60, WORD, true);
  const at = rise.letter(0);
  rise.step(0, WORD, true);
  expect(rise.letter(0)).toBe(at);
});

it("simply stands when nothing may move", () => {
  const rise = new Rise();
  rise.stand();
  expect(rise.height(rise.letter(5))).toBeCloseTo(1, 5);
  expect(rise.light).toBe(1);
  expect(rise.moving).toBe(false);
});

it("keeps the picture steady on a quick scroll, and with the page once the word stands", () => {
  const rise = new Rise();
  /* the page is at its end at once, the camera still on its way: the picture goes with the camera */
  expect(rise.left(0, 0.95)).toBeCloseTo(0.95, 5);
  expect(rise.left(0.2, 0.6)).toBeCloseTo(0.6, 5);
  for (let t = 0; t < RISEN; t += 1 / 60) rise.step(1 / 60, WORD, true);
  expect(rise.left(0.2, 0.1)).toBeCloseTo(0.2, 5);
  /* thrown up the page: no further than the word is seen */
  expect(rise.left(3, 0.1)).toBeLessThan(0.4);
});

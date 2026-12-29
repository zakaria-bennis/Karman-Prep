import { expect, it } from "vitest";
import { FEEL_MS, LATE_ONES, REST_MS, Strain } from "./strain";

/** Feels it `n` times in a row, `late` ms late each time. */
const clock = () => {
  const strain = new Strain();
  let now = 0;
  return (late: number, n: number) => {
    for (let i = 0; i < n; i++) strain.feel(late, (now += FEEL_MS));
    return strain.held;
  };
};
const rest = REST_MS / FEEL_MS;

it("holds after late pictures in a row, never for one", () => {
  const feel = clock();
  expect(feel(200, LATE_ONES - 1)).toBe(false);
  expect(feel(16, 1)).toBe(false);
  expect(feel(200, LATE_ONES - 1)).toBe(false);
  expect(feel(200, 1)).toBe(true);
});

it("lets go once it is easy again, not while it is still late", () => {
  const feel = clock();
  feel(200, LATE_ONES);
  expect(feel(200, rest * 2)).toBe(true);
  expect(feel(16, 4)).toBe(false);
});

it("rests twice as long when it comes straight back", () => {
  const feel = clock();
  feel(200, LATE_ONES);
  expect(feel(16, rest)).toBe(false);
  feel(200, LATE_ONES);
  expect(feel(16, rest + 2)).toBe(true);
  expect(feel(16, rest)).toBe(false);
});

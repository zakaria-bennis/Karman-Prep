import { expect, it } from "vitest";
import { SKILLS72 } from "./ids72";
import { workOn } from "./work-on";

const math = SKILLS72.filter((s) => s.section === "Math");
const [first, second, third, fourth] = math;
const levels = { [second.name]: 2, [third.name]: 1, [fourth.name]: 3 };

it("takes what cost the most on the last exam, then the week's focus, then the lowest begun", () => {
  const costly = ["rw-main-idea", fourth.id];
  expect(workOn("Math", { costly, focus: [second.name], levels })).toBe(fourth);
  expect(workOn("Math", { costly: [], focus: [second.name], levels })).toBe(second);
  expect(workOn("Math", { levels })).toBe(third);
});

it("leaves Gold skills until everything else is Gold, then takes the ones short of Platinum", () => {
  const gold = Object.fromEntries(math.map((s) => [s.name, 3]));
  expect(workOn("Math", { levels: { ...gold, [third.name]: 0 } })).toBe(third);
  expect(workOn("Math", { levels: { ...gold, [first.name]: 4 } })).toBe(second);
});

it("starts a new student at the first skill of the section", () => {
  expect(workOn("Math", { levels: {} })).toBe(first);
  expect(workOn("Reading and Writing", { levels: {} }).section).toBe("Reading and Writing");
});

it("never gives back the skill they are coming from", () => {
  expect(workOn("Math", { costly: [first.id], levels: {}, not: first.id })).toBe(second);
});

import { expect, it } from "vitest";
import { SKILLS72 } from "./ids72";
import { after, inOrder } from "./order";

it("holds every skill of both subjects once", () => {
  for (const section of ["Math", "Reading and Writing"] as const) {
    const ids = inOrder(section).map((s) => s.id);
    expect([...ids].sort()).toEqual(
      SKILLS72.filter((s) => s.section === section)
        .map((s) => s.id)
        .sort()
    );
  }
});

it("goes on from a skill, passes over the Gold ones, and comes round to what was left behind", () => {
  const all = inOrder("Math");
  const names = (levels: Record<string, number>, from: number, count: number) =>
    after("Math", all[from].id, levels, count).map((s) => s.name);
  expect(names({}, 0, 2)).toEqual([all[1].name, all[2].name]);
  expect(names({ [all[1].name]: 3, [all[2].name]: 2 }, 0, 2)).toEqual([all[2].name, all[3].name]);
  expect(names({}, all.length - 1, 1)).toEqual([all[0].name]);
  expect(names(Object.fromEntries(all.map((s) => [s.name, 4])), 0, 6)).toEqual([]);
});

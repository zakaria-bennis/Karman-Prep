import { expect, it } from "vitest";
import type { RealWork } from "@/lib/portal/homework";
import { SKILLS72 } from "./ids72";
import { nextSet } from "./next-set";

const math = SKILLS72.filter((s) => s.section === "Math");
const reading = SKILLS72.filter((s) => s.section === "Reading and Writing");
const levels = { [math[2].name]: 1 };
/** A piece of the study plan, so many days from today. */
const piece = (skillId: string, from: number, over: Record<string, unknown> = {}) => {
  const { state = "todo", type = "set", ...task } = over;
  return {
    id: `${skillId}${from}`,
    from,
    state,
    task: { type, skillId, ...task },
  } as unknown as RealWork;
};

it("offers the study plan's own set for the subject, today's before what was missed or lies ahead", () => {
  const work = [
    piece(math[7].id, 2),
    piece(math[5].id, -1, { state: "missing" }),
    piece(reading[1].id, 0),
    piece(math[6].id, 0, { aim: "easier" }),
  ];
  expect(nextSet("Math", { levels, work })).toEqual({
    skillId: math[6].id,
    name: math[6].name,
    aim: "easier",
    planned: true,
  });
  expect(nextSet("Reading and Writing", { levels, work })).toMatchObject({
    skillId: reading[1].id,
    planned: true,
  });
});

it("passes over what is done, what is locked and what is not a set, and then offers a weak skill", () => {
  const work = [
    piece(math[6].id, 0, { state: "done" }),
    piece(math[7].id, 0, { locked: true }),
    piece(math[8].id, 0, { type: "lesson" }),
  ];
  expect(nextSet("Math", { levels, work })).toEqual({
    skillId: math[2].id,
    name: math[2].name,
    planned: false,
  });
  expect(nextSet("Math", { levels }).planned).toBe(false);
});

it('a skill with answers in it, short of Bronze, is not "Not started"', () => {
  const none = nextSet("Math", { levels: {} });
  expect(none.fresh).toBe(true);
  expect(nextSet("Math", { levels: {}, tried: [none.name] }).fresh).toBeUndefined();
});

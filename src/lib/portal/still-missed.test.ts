import { expect, it } from "vitest";
import { stillMissed } from "./still-missed";

const q = (questionId: string, right: boolean, skill = "Circles") => ({ questionId, right, skill });

it("counts a question only while its last answer was wrong", () => {
  const sittings = [
    { id: "r:3", asked: [q("a", true)] },
    { id: "r:2", asked: [q("b", false), q("c", true, "Lines")] },
    { id: "r:1", asked: [q("a", false), q("b", true), q("c", false, "Lines")] },
  ];
  expect(stillMissed(sittings, "Circles")).toEqual({ left: 1, fixed: 1 });
  expect(stillMissed(sittings, "Lines")).toEqual({ left: 0, fixed: 1 });
  expect(stillMissed([], "Lines")).toEqual({ left: 0, fixed: 0 });
});

it("leaves out the old practice sessions, which a review cannot bring back", () => {
  expect(stillMissed([{ id: "c:1", asked: [q("a", false)] }], "Circles").left).toBe(0);
});

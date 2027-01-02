// What a question is called in the Mistake Log, and where the goal's words go on a graph of Progress.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { fromReal, numbered } from "./mistakeLogData";
import { goalSpot } from "./ProgressGraph";
import { everySkill } from "./progressBreakdowns";

it("numbers an exam's question as the exam does, and any other by its place in its set", () => {
  const skill = everySkill[0].skill.name;
  const of = (id: string, mode: string) =>
    fromReal([
      {
        id: id.slice(0, 3),
        day: 1,
        mode,
        name: "",
        at: 0,
        began: "",
        asked: [{ id, skill, right: false, seconds: 1 }],
      },
    ] as never)[0].asked[0];
  expect(numbered(of("e:x:214", "exam"))).toBe("Question 15, module 1");
  expect(numbered(of("e:x:103", "exam"))).toBe("Question 4, module 2");
  expect(numbered(of("r:x:0", "skill"))).toBe("Question 1");
});

it("puts the goal's words where the graph does not run through them", () => {
  const plot = { x: (d: number) => d, y: (v: number) => v, left: 0, right: 300, floor: 200 };
  const goal = { value: 100, label: "Your goal 1:22" };
  // it runs along just over the goal at the start, and well clear of it at the end
  const points = [
    { day: 0, value: 90 },
    { day: 120, value: 90 },
    { day: 180, value: 20 },
    { day: 300, value: 20 },
  ];
  expect(goalSpot(points, goal, plot)).toEqual({ start: true, below: true });
  const crossed = [
    { day: 0, value: 60 },
    { day: 130, value: 140 },
    { day: 300, value: 20 },
  ];
  expect(goalSpot(crossed, goal, plot)).toMatchObject({ start: false });
});

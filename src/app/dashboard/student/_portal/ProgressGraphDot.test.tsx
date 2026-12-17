// @vitest-environment jsdom
// One day of data is a line of one point, which draws nothing: the graph shows it as a dot.
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { Graph } from "./ProgressGraph";
import type { Student } from "./progressData";

class Watch {
  constructor(private fn: (e: { contentRect: { width: number; height: number } }[]) => void) {}
  observe() {
    this.fn([{ contentRect: { width: 600, height: 240 } }]);
  }
  disconnect() {}
}
afterEach(() => cleanup());

const student = { label: "real", days: 10, exams: [], now: 0, testIn: null } as unknown as Student;
const draw = (points: { day: number; value: number }[]) => {
  globalThis.ResizeObserver = Watch as never;
  let out!: ReturnType<typeof render>;
  act(() => {
    out = render(
      <Graph
        student={student}
        from={0}
        points={points}
        ticks={[0, 50, 100]}
        label="Pacing"
        say={() => ""}
        at={null}
        setAt={() => {}}
      />
    );
  });
  return out.container;
};

describe("the graph", () => {
  it("draws one point as a dot", () => {
    expect(draw([{ day: 10, value: 60 }]).querySelector("circle[data-only]")).not.toBeNull();
  });

  it("draws no extra dot for a line of many points", () => {
    const c = draw([
      { day: 9, value: 60 },
      { day: 10, value: 50 },
    ]);
    expect(c.querySelector("circle[data-only]")).toBeNull();
  });
});

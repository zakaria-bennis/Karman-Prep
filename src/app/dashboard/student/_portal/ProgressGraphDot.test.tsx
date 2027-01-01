// @vitest-environment jsdom
// One day of data is a line of one point, which draws nothing: the graph shows it as a dot.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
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
const draw = (
  points: { day: number; value: number }[],
  more: { stops?: number[]; setAt?: (at: number | null) => void; from?: number; days?: number } = {}
) => {
  globalThis.ResizeObserver = Watch as never;
  let out!: ReturnType<typeof render>;
  act(() => {
    out = render(
      <Graph
        student={{ ...student, days: more.days ?? 10 }}
        from={more.from ?? 0}
        points={points}
        ticks={[0, 50, 100]}
        label="Pacing"
        say={() => ""}
        at={null}
        setAt={more.setAt ?? (() => {})}
        stops={more.stops}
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

  it("stops only on the days whose number is known", () => {
    const setAt = vi.fn();
    const points = [1, 2, 3, 4, 5].map((day) => ({ day, value: 50 + day }));
    const c = draw(points, { stops: [1, 4, 5], setAt, from: 1, days: 5 });
    const slider = c.querySelector('[role="slider"]')!;
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(setAt).toHaveBeenLastCalledWith(3);
    fireEvent.keyDown(slider, { key: "Home" });
    expect(setAt).toHaveBeenLastCalledWith(0);
  });
});

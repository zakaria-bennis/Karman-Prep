// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FixMistakes } from "./MistakeLogFix";
import { fromReal, toFix, type RealSitting } from "./mistakeLogData";

afterEach(cleanup);

const asked = (questionId: string, right: boolean) => ({
  id: `${questionId}-${right}`,
  questionId,
  skill: "Circles and radians",
  right,
  seconds: 60,
  picked: 0,
  sample: { prompt: "", choices: [], answer: 0, why: "" },
  bookmarked: false,
  flagged: false,
});
const sitting = (id: string, day: number, ...all: ReturnType<typeof asked>[]): RealSitting => ({
  id,
  day,
  mode: "daily",
  name: "Daily 10",
  at: 0,
  asked: all,
});
const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i}`);

describe("what is still to fix", () => {
  const log = fromReal([
    sitting("r:3", 3, asked("a", true), asked("b", false)),
    sitting("c:2", 2, asked("old", false)),
    sitting("r:1", 1, asked("a", false), asked("b", false), asked("d", true)),
  ]).flatMap((s) => s.asked);

  it("counts a question once, and one answered right since as fixed", () => {
    expect(toFix(log)).toEqual({ left: ["b"], fixed: 1 });
  });

  it("marks only the misses a review can bring back", () => {
    expect(log.map((q) => q.fixed)).toEqual([undefined, false, undefined, true, false, undefined]);
  });
});

describe("the button on top of the Mistake Log", () => {
  it("starts a review of just what it counts", () => {
    const onFix = vi.fn();
    render(<FixMistakes left={ids(5)} fixed={2} locked={false} onFix={onFix} />);
    fireEvent.click(screen.getByRole("button", { name: "Fix 5 mistakes, about 10 minutes" }));
    expect(onFix.mock.calls[0][0]).toEqual(ids(5));
    expect(screen.getByText("5").parentElement?.textContent).toBe("5 to fix");
    expect(screen.getByText("2").parentElement?.textContent).toBe("2 fixed");
  });

  it("takes ten at a time and says how many are left", () => {
    const onFix = vi.fn();
    render(<FixMistakes left={ids(34)} fixed={0} locked={false} onFix={onFix} />);
    fireEvent.click(screen.getByRole("button", { name: /^Fix 10 mistakes/ }));
    expect(onFix.mock.calls[0][0]).toEqual(ids(34).slice(0, 10));
    expect(screen.getByText("34").parentElement?.textContent).toBe("34 to fix");
  });

  it("says when all are fixed, and nothing when there were none", () => {
    const { container, rerender } = render(
      <FixMistakes left={[]} fixed={12} locked={false} onFix={vi.fn()} />
    );
    expect(screen.getByText("All 12 mistakes fixed")).toBeTruthy();
    rerender(<FixMistakes left={[]} fixed={0} locked={false} onFix={vi.fn()} />);
    expect(container.textContent).toBe("");
  });

  it("is not offered once Free's questions are used up", () => {
    render(<FixMistakes left={ids(3)} fixed={0} locked onFix={vi.fn()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("3").parentElement?.textContent).toBe("3 to fix");
  });
});

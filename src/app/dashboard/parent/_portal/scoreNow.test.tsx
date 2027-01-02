// @vitest-environment jsdom
// The number over Home's line keeps the room of its longest score, so nothing beside it moves while a finger
// goes along a line that crosses 1000.
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ChildView } from "@/lib/parent/view";

const scores = vi.hoisted(() => ({ said: [990, 1010] }));
vi.mock("@/app/dashboard/student/_portal/ProgressGraph", () => ({ Graph: () => null }));
vi.mock("@/app/dashboard/student/_portal/progressData", async (real) => ({
  ...(await real<object>()),
  dateOf: () => new Date(2027, 0, 2),
  short: () => "Jan 2",
  predict: () => scores.said.map((total, i) => ({ day: 60 + i, total })),
  saidOn: () => scores.said.map((total) => ({ total })),
}));

import { ScoreNow } from "./ScoreNow";

const child = {
  student: { days: 62, testIn: 30, exams: [] },
  guarantee: null,
  planId: "pro",
} as unknown as ChildView;

describe("the score now", () => {
  it("keeps four digits of room on a line that crosses 1000", () => {
    scores.said = [990, 1010];
    const { container } = render(<ScoreNow child={child} />);
    const number = container.querySelector<HTMLElement>('[data-size="score"] > span');
    expect(number?.textContent).toBe("1010");
    expect(number?.style.minWidth).toContain("4 *");
  });

  it("keeps three where no score has four", () => {
    scores.said = [880, 990];
    const { container } = render(<ScoreNow child={child} />);
    const number = container.querySelector<HTMLElement>('[data-size="score"] > span');
    expect(number?.textContent).toBe("990");
    expect(number?.style.minWidth).toContain("3 *");
  });
});

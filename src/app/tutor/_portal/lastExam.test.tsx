// @vitest-environment jsdom
// The last exam's day on a student's page: an exam of another year says which.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./teach-actions", () => ({ actionSaveNote: vi.fn() }));

import { LastExam } from "./StudentPanels";

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 1, 12) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([
  [new Date(2026, 0, 30, 12), "Jan 30, 2026"],
  [new Date(2026, 11, 31, 12), "Yesterday"],
  [new Date(2027, 0, 1, 9), "Today"],
])("%s is %s", (at, word) => {
  const half = { score: 530, change: null };
  render(
    <LastExam
      exam={{
        at: at.toISOString(),
        total: 1060,
        change: null,
        reading: half,
        math: half,
        costly: [],
      }}
    />
  );
  expect(screen.getByText(word)).toBeInTheDocument();
});

it("says each section's change apart from the other", () => {
  const half = (change: number) => ({ score: 530, change });
  const { container } = render(
    <LastExam
      exam={{
        ...{ at: new Date().toISOString(), total: 1060, change: 20, costly: [] },
        ...{ reading: half(20), math: half(0) },
      }}
    />
  );
  expect(container).toHaveTextContent("+20 Reading and Writing, 0 Math");
});

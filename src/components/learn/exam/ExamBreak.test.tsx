// @vitest-environment jsdom
// The break ends when the server says so, on a device whose own clock is set during it.
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";

vi.mock("@/components/portal/karman/Karman", () => ({ Karman: () => null }));
vi.mock("@/components/quiz-flows/FlowStage", () => ({
  Go: ({ children }: { children: React.ReactNode }) => <button type="button">{children}</button>,
}));

import { ExamBreak } from "./ExamBreak";

const NOW = Date.parse("2026-12-12T16:10:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("a clock set back does not make the break longer: Math's start is not missed", async () => {
  const onOver = vi.fn();
  const onClockMoved = vi.fn(async () => undefined);
  const at = (serverNow: string) => (
    <ExamBreak
      endsAt={iso(NOW + 600_000)}
      serverNow={serverNow}
      busy={false}
      onResume={() => undefined}
      onOver={onOver}
      onClockMoved={onClockMoved}
    />
  );
  const shown = render(at(iso(NOW)));
  await wait(60_000);
  vi.setSystemTime(Date.now() - 1_800_000);
  await wait(1_000);
  expect(onClockMoved).toHaveBeenCalledOnce();
  shown.rerender(at(iso(NOW + 61_000)));
  await wait(250);
  expect(screen.getByRole("timer").textContent).toMatch(/^0?8:5\d$/);
  await wait(540_000);
  expect(onOver).toHaveBeenCalled();
});

it("the first drawing shows the same time on a server and a device whose clocks differ", () => {
  const page = (
    <ExamBreak
      endsAt={iso(NOW + 600_000)}
      serverNow={iso(NOW)}
      busy={false}
      onResume={() => undefined}
      onOver={() => undefined}
      onClockMoved={async () => undefined}
    />
  );
  const there = renderToString(page);
  vi.setSystemTime(NOW + 7_300_000);
  expect(renderToString(page)).toBe(there);
  expect(there).toContain("10:00");
});

it("on a dropped connection Math is asked for again until it comes", async () => {
  const onOver = vi.fn();
  render(
    <ExamBreak
      endsAt={iso(NOW + 1_000)}
      serverNow={iso(NOW)}
      busy={false}
      onResume={() => undefined}
      onOver={onOver}
      onClockMoved={async () => undefined}
    />
  );
  await wait(1_250);
  expect(onOver).toHaveBeenCalledTimes(1);
  await wait(10_500);
  expect(onOver).toHaveBeenCalledTimes(3);
});

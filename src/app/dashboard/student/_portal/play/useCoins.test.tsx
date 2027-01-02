// @vitest-environment jsdom
// The coins an ending paid: the counter says them also where no coin can be drawn.
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/painting/motion", async (actual) => ({
  ...(await actual<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => false,
}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
// a device that draws nothing: no coin ever lands
vi.mock("@/components/quiz-flows/CoinBurst", () => ({ CoinBurst: () => null }));
import { useCoins } from "./endParts";

function Ending({ unpaid }: { unpaid?: boolean }) {
  const corner = useRef<HTMLDivElement>(null);
  useCoins({ coins: 24, wallet: 100, unpaid }, corner, 1);
  return (
    <div ref={corner} data-testid="corner">
      <b>100</b>
    </div>
  );
}
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("counts up once the flight's time is over, though nothing flew", () => {
  render(<Ending />);
  act(() => void vi.advanceTimersByTime(10_000));
  expect(screen.getByTestId("corner").textContent).toBe("124");
});

it("leaves the counter when nothing was paid", () => {
  render(<Ending unpaid />);
  act(() => void vi.advanceTimersByTime(10_000));
  expect(screen.getByTestId("corner").textContent).toBe("100");
});

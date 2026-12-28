// @vitest-environment jsdom
// A page change is made even when the page it goes to never has its code.
import { act, cleanup, render, screen } from "@testing-library/react";
import { Suspense, lazy, useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SURE_MS, useSureMove } from "./useSureMove";

const Never = lazy(() => new Promise<never>(() => {}));
function Portal() {
  const [page, setPage] = useState("homework");
  const move = useSureMove();
  return (
    <>
      {["homework", "progress", "chat"].map((to) => (
        <button key={to} onClick={() => move(() => setPage(to))}>
          {to}
        </button>
      ))}
      <Suspense fallback={<p>on its way: {page}</p>}>
        {page === "progress" ? <Never /> : <p>shown: {page}</p>}
      </Suspense>
    </>
  );
}
const press = async (name: string, ms: number) => {
  await act(async () => screen.getByRole("button", { name }).click());
  await act(async () => vi.advanceTimersByTimeAsync(ms));
};
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("keeps the page on screen a moment, then goes and shows the next one is on its way", async () => {
  render(<Portal />);
  await press("progress", SURE_MS - 100);
  expect(screen.getByText("shown: homework")).toBeTruthy();
  await act(async () => vi.advanceTimersByTimeAsync(200));
  expect(screen.getByText("on its way: progress")).toBeTruthy();
});

it("goes to the page pressed last, and stays there", async () => {
  render(<Portal />);
  await press("progress", 300);
  await press("chat", 10);
  expect(screen.getByText("shown: chat")).toBeTruthy();
  await act(async () => vi.advanceTimersByTimeAsync(SURE_MS * 3));
  expect(screen.getByText("shown: chat")).toBeTruthy();
});

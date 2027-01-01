// @vitest-environment jsdom
// Taking a student out changes the class's code: the teacher is told the new one, or that it did not change,
// and the words stay long enough to copy them.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Ask } from "./Ask";
import { Told } from "./Told";

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}));

it.each([
  "Mia left Period 3. The class's new code is KRMN42.",
  "Mia left Period 3. Its code did not change: make a new one so they can't come back with it.",
])("says what became of the class's code: %s", async (message) => {
  render(
    <Told>
      <Ask
        title="Remove Mia Cole?"
        yes="Remove"
        no="Keep Mia"
        act={async () => ({ ok: true, message })}
        trigger={(ask) => (
          <button type="button" onClick={ask}>
            Take out
          </button>
        )}
      >
        They leave the class.
      </Ask>
    </Told>
  );
  const line = () => document.querySelector("[data-told]")?.textContent;
  fireEvent.click(screen.getByRole("button", { name: "Take out" }));
  // a second tap of the same press answers nothing
  await act(() => vi.advanceTimersByTimeAsync(1000));
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(line()).toBe(message);
  await act(() => vi.advanceTimersByTimeAsync(5500));
  expect(line()).toBe(message);
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  expect(line()).toBe("");
});

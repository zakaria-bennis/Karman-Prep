// @vitest-environment jsdom
// Taking a student out changes the class's code: the teacher is told the new one, or that it did not change,
// and the words stay long enough to copy them.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Ask } from "./Ask";
import { Told, useTell } from "./Told";

const at = vi.hoisted(() => ({ path: "/school" }));

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => at.path,
}));

it.each([
  "Mia Lopez is out of Period 3. The class's new code is KRMN42.",
  "Mia Lopez is out of Period 3. Its code did not change: make a new one so they can't come back with it.",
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

it("words of a press that opens another page wait for it, however long it takes", async () => {
  const Make = () => {
    const tell = useTell();
    return (
      <i onClick={() => tell("Period 2 is ready. Another class has the same name.", true)}>Make</i>
    );
  };
  const page = () => (
    <Told>
      <Make />
    </Told>
  );
  const { rerender } = render(page());
  const line = () => document.querySelector("[data-told]")?.textContent;
  fireEvent.click(screen.getByText("Make"));
  await act(() => vi.advanceTimersByTimeAsync(12_000));
  expect(line()).toContain("Another class has the same name.");
  at.path = "/school/classes/c";
  rerender(page());
  await act(() => vi.advanceTimersByTimeAsync(4000));
  expect(line()).toContain("Another class has the same name.");
  await act(() => vi.advanceTimersByTimeAsync(4000));
  expect(line()).toBe("");
});

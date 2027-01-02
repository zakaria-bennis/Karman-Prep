// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SheetPhone } from "./SheetPhone";

const screenIs = (phone: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: phone && q.includes("699") }));
const Sheet = ({ onClose }: { onClose: () => void }) => (
  <div role="dialog">
    <SheetPhone onClose={onClose} />
    <p>Words</p>
  </div>
);
const pull = (from: number, to: number) => {
  const on = screen.getByText("Words");
  const at = (clientY: number) => ({ clientX: 50, clientY });
  fireEvent.touchStart(on, { touches: [at(from)] });
  fireEvent.touchMove(on, { touches: [at(from + 10)] });
  fireEvent.touchMove(on, { touches: [at(to)] });
  fireEvent.touchEnd(on, { touches: [], changedTouches: [at(to)] });
};

beforeEach(() => screenIs(true));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// first here: a sheet closed another way takes its step back a moment later
it("closes at the phone's Back", async () => {
  const close = vi.fn();
  render(<Sheet onClose={close} />);
  window.history.back();
  await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));
});

it("holds the page behind still while any sheet is open", () => {
  const one = render(<Sheet onClose={() => {}} />);
  const two = render(<Sheet onClose={() => {}} />);
  two.unmount();
  expect(document.documentElement.hasAttribute("data-sheet-open")).toBe(true);
  one.unmount();
  expect(document.documentElement.hasAttribute("data-sheet-open")).toBe(false);
});

it("closes at a swipe down, and not at a swipe up", () => {
  const close = vi.fn();
  render(<Sheet onClose={close} />);
  pull(300, 100);
  expect(close).not.toHaveBeenCalled();
  pull(100, 500);
  expect(close).toHaveBeenCalledTimes(1);
});

it("does none of it on a laptop", () => {
  screenIs(false);
  const close = vi.fn();
  render(<Sheet onClose={close} />);
  pull(100, 500);
  expect(close).not.toHaveBeenCalled();
});

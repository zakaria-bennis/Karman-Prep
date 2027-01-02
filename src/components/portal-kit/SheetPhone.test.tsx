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

const Window = ({ onClose, name = "One" }: { onClose: () => void; name?: string }) => (
  <div role="dialog" aria-label={name}>
    <SheetPhone onClose={onClose} />
    <button type="button">{name} first</button>
    <button type="button">{name} last</button>
  </div>
);

it("takes the keyboard in, keeps Tab inside and gives the focus back", () => {
  // jsdom lays nothing out, so everything would count as hidden
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([1] as unknown as DOMRectList);
  render(<button type="button">Open</button>);
  const opener = screen.getByText("Open");
  opener.focus();
  const shown = render(<Window onClose={() => {}} />);
  const box = screen.getByRole("dialog");
  expect(document.activeElement).toBe(box);
  fireEvent.keyDown(box, { key: "Tab" });
  expect(document.activeElement).toBe(screen.getByText("One first"));
  fireEvent.keyDown(box, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(screen.getByText("One last"));
  fireEvent.keyDown(box, { key: "Tab" });
  expect(document.activeElement).toBe(screen.getByText("One first"));
  shown.unmount();
  expect(document.activeElement).toBe(opener);
  vi.restoreAllMocks();
});

it("closes only the window on top at Escape", () => {
  const under = vi.fn();
  const top = vi.fn();
  render(<Window onClose={under} />);
  render(<Window onClose={top} name="Two" />);
  fireEvent.keyDown(screen.getByText("Two first"), { key: "Escape" });
  expect(top).toHaveBeenCalledTimes(1);
  expect(under).not.toHaveBeenCalled();
});

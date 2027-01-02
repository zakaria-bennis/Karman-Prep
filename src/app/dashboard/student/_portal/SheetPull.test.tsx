// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SheetPull } from "./SheetPull";

vi.mock("./play/backCloses", () => ({ BackCloses: () => null }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

const phone = (is: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches: is,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
const show = (onClose: () => void, pull = true) =>
  render(
    <div role="dialog" aria-label="Box">
      <SheetPull onClose={onClose} pull={pull} />
      <p>Words</p>
      <input aria-label="Field" />
    </div>
  );
const pullDown = (from: HTMLElement, by: number) => {
  Object.defineProperty(screen.getByRole("dialog"), "offsetHeight", { value: 400 });
  fireEvent.touchStart(from, { touches: [{ clientX: 50, clientY: 100 }] });
  fireEvent.touchMove(from, { touches: [{ clientX: 50, clientY: 110 }] });
  fireEvent.touchMove(from, { touches: [{ clientX: 50, clientY: 110 + by }] });
  fireEvent.touchEnd(from, { touches: [] });
};

beforeEach(() => phone(true));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("closes when it is pulled far enough down, and not before", () => {
  const close = vi.fn();
  show(close);
  pullDown(screen.getByText("Words"), 20);
  expect(close).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog").style.translate).toBe("0 0");
  pullDown(screen.getByText("Words"), 200);
  expect(close).toHaveBeenCalledTimes(1);
});

it("is not pulled by a finger in a field, nor while it may not close", () => {
  const close = vi.fn();
  show(close);
  pullDown(screen.getByLabelText("Field"), 200);
  cleanup();
  show(close, false);
  pullDown(screen.getByText("Words"), 200);
  expect(close).not.toHaveBeenCalled();
});

it("holds the page behind still on a phone, and lets it go after", () => {
  const page = document.documentElement;
  const { unmount } = show(() => {});
  expect(page.style.overflow).toBe("hidden");
  unmount();
  expect(page.style.overflow).toBe("");
  phone(false);
  show(() => {});
  expect(page.style.overflow).toBe("");
});

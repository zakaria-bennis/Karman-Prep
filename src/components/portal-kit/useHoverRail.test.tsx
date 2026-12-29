// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { REST_MS, useHoverRail } from "./useHoverRail";

/** jsdom does not know :focus-visible: say whether keyboard focus is showing, leave the rest alone. */
const original = Element.prototype.matches;
const focusVisible = (on: boolean) =>
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, s: string) {
    return s === ":focus-visible" ? on : original.call(this, s);
  });

/** A rail as the portals draw one, on a plain <nav> (the motion-only props are left off). */
function Rail({ rail = true, keep = false }: { rail?: boolean; keep?: boolean }) {
  const { navProps } = useHoverRail(rail, keep);
  const { initial: _initial, animate: _animate, ...dom } = navProps;
  return (
    <>
      <nav aria-label="Rail" {...dom}>
        <a href="#library">Library</a>
        <button type="button" aria-expanded={false}>
          Account
        </button>
      </nav>
      <main>Page</main>
    </>
  );
}

const nav = () => screen.getByRole("navigation", { name: "Rail" });
const isOpen = () => nav().hasAttribute("data-open");

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the desktop rail", () => {
  it("is closed to its icons until the pointer rests on it", () => {
    render(<Rail />);
    expect(isOpen()).toBe(false);
    fireEvent.pointerEnter(nav());
    act(() => void vi.advanceTimersByTime(REST_MS - 20));
    expect(isOpen()).toBe(false);
    act(() => void vi.advanceTimersByTime(40));
    expect(isOpen()).toBe(true);
  });

  it("does not open while the pointer is still on its way to an icon", () => {
    render(<Rail />);
    fireEvent.pointerEnter(nav(), { clientX: 40, clientY: 30 });
    for (let y = 60; y <= 360; y += 30) {
      act(() => void vi.advanceTimersByTime(60));
      fireEvent.pointerMove(nav(), { clientX: 40, clientY: y });
    }
    expect(isOpen()).toBe(false);
    act(() => void vi.advanceTimersByTime(REST_MS + 20));
    expect(isOpen()).toBe(true);
  });

  it("closes the moment an item is pressed, and stays closed until the pointer has left", () => {
    const { unmount } = render(<Rail />);
    const at = { clientX: 40, clientY: 90 };
    const rested = () => act(() => void vi.advanceTimersByTime(REST_MS + 20));
    fireEvent.pointerEnter(nav(), at);
    rested();
    expect(isOpen()).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: "Library" }), { ...at, detail: 1 });
    expect(isOpen()).toBe(false);
    fireEvent.pointerMove(nav(), { clientX: 60, clientY: 120 });
    rested();
    expect(isOpen()).toBe(false);
    // the page that opened drew a new rail under the same pointer
    unmount();
    render(<Rail />);
    fireEvent.pointerEnter(nav(), { clientX: 42, clientY: 91 });
    rested();
    expect(isOpen()).toBe(false);
    fireEvent.pointerLeave(nav());
    fireEvent.pointerEnter(nav(), { clientX: 30, clientY: 200 });
    rested();
    expect(isOpen()).toBe(true);
  });

  it("stays open for a press on what opens inside it, and for the keyboard's own press", () => {
    render(<Rail />);
    fireEvent.pointerEnter(nav(), { clientX: 40, clientY: 90 });
    act(() => void vi.advanceTimersByTime(REST_MS + 20));
    fireEvent.click(screen.getByRole("button", { name: "Account" }), { detail: 1 });
    expect(isOpen()).toBe(true);
    fireEvent.click(screen.getByRole("link", { name: "Library" }), { detail: 0 });
    expect(isOpen()).toBe(true);
  });

  it("stays closed when it comes up under a pointer that is not moving (a quiz was left)", () => {
    render(<Rail />);
    const at = { clientX: 40, clientY: 30 };
    fireEvent.pointerDown(document.body, at);
    fireEvent.pointerEnter(nav(), at);
    act(() => void vi.advanceTimersByTime(500));
    expect(isOpen()).toBe(false);
    fireEvent.pointerMove(nav(), { clientX: 41, clientY: 30 });
    act(() => void vi.advanceTimersByTime(REST_MS + 20));
    expect(isOpen()).toBe(true);
  });

  it("waits a moment before closing, so crossing its edge by a pixel does not snap it shut", () => {
    render(<Rail />);
    fireEvent.pointerEnter(nav());
    act(() => void vi.advanceTimersByTime(REST_MS + 20));
    fireEvent.pointerLeave(nav());
    act(() => void vi.advanceTimersByTime(100));
    expect(isOpen()).toBe(true);
    fireEvent.pointerEnter(nav());
    act(() => void vi.advanceTimersByTime(300));
    expect(isOpen()).toBe(true);
    fireEvent.pointerLeave(nav());
    act(() => void vi.advanceTimersByTime(160));
    expect(isOpen()).toBe(false);
  });

  it("opens when the keyboard tabs in, and Escape closes it and gives focus back to the page", () => {
    focusVisible(true);
    render(<Rail />);
    const link = screen.getByRole("link", { name: "Library" });
    act(() => link.focus());
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(link, { key: "Escape" });
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });

  it("does not open from focus that only comes back with the window", () => {
    focusVisible(false);
    render(<Rail />);
    act(() => screen.getByRole("link", { name: "Library" }).focus());
    expect(isOpen()).toBe(false);
  });

  it("stays open while the account menu it owns is open, Escape included", () => {
    render(<Rail keep />);
    expect(isOpen()).toBe(true);
    fireEvent.pointerLeave(nav());
    act(() => void vi.advanceTimersByTime(500));
    fireEvent.keyDown(screen.getByRole("link", { name: "Library" }), { key: "Escape" });
    expect(isOpen()).toBe(true);
  });

  it("never opens where there is no rail (touch screens keep the bar)", () => {
    render(<Rail rail={false} keep />);
    fireEvent.pointerEnter(nav());
    act(() => void vi.advanceTimersByTime(500));
    expect(isOpen()).toBe(false);
  });
});

describe("Escape on the open rail", () => {
  it("closes only the rail: the page under it (a number's page) hears nothing", () => {
    focusVisible(true);
    const page = vi.fn();
    window.addEventListener("keydown", page);
    render(<Rail />);
    const link = screen.getByRole("link", { name: "Library" });
    act(() => link.focus());
    fireEvent.keyDown(link, { key: "Escape" });
    expect(isOpen()).toBe(false);
    expect(page).not.toHaveBeenCalled();
    // with the rail closed, Escape belongs to the page again
    fireEvent.keyDown(screen.getByRole("main"), { key: "Escape" });
    expect(page).toHaveBeenCalledTimes(1);
    window.removeEventListener("keydown", page);
  });
});

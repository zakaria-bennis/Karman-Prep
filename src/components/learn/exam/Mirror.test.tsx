// @vitest-environment jsdom
// The glass rows at the end of an exam: the number is read out whole whatever it is counting through, and a browser
// that cannot paint the glass keeps the plain pane (no error, nothing marked as painted).
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Cost, Mirror } from "./Mirror";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Cost", () => {
  it("says the full number while it counts up", () => {
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const { container } = render(<Cost n={48} unit="points" />);
    expect(screen.getByText("48 points")).toBeTruthy();
    expect(container.querySelector("[data-full] > span")?.textContent).toBe("0");
  });

  it("stands at the full number under reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { container } = render(<Cost n={48} unit="points" />);
    expect(container.querySelector("[data-full] > span")?.textContent).toBe("48");
  });
});

describe("Mirror", () => {
  it("leaves the plain pane where the glass cannot be painted, and goes quietly", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { container, unmount } = render(<Mirror />);
    expect(container.querySelector("canvas")?.hasAttribute("data-lit")).toBe(false);
    expect(() => act(() => unmount())).not.toThrow();
  });
});

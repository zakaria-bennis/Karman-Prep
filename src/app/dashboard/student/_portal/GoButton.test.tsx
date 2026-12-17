// @vitest-environment jsdom
// The main start button acts at once and its turning ring always stops (review of PR 436): when the
// start stays on the page (a sheet over it), when the start throws, and when a slow start settles or
// runs past the ceiling. A second press while a start is still on its way is not a second start.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({ usePortalData: () => null, useStreak: () => 0 }));
vi.mock("./upgradeStore", () => ({ askUpgrade: vi.fn() }));
vi.mock("./buzz", () => ({ buzz: vi.fn() }));

import { GO_CEILING_MS, GO_RING_MS, GoButton } from "./GoButton";

const button = () => screen.getByRole("button", { name: "Start" });
const turning = () => button().getAttribute("aria-busy") === "true";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("GoButton", () => {
  it("starts at once and stops the ring after a moment when the start leaves", () => {
    const onDone = vi.fn();
    render(<GoButton onDone={onDone}>Start</GoButton>);
    fireEvent.click(button());
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(turning()).toBe(true);
    fireEvent.click(button());
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(GO_RING_MS));
    expect(turning()).toBe(false);
  });

  it("is ready again at once when the start stayed on the page (a sheet opened over it)", () => {
    const onDone = vi.fn(() => false);
    render(<GoButton onDone={onDone}>Start</GoButton>);
    fireEvent.click(button());
    expect(turning()).toBe(false);
    fireEvent.click(button());
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("never turns for ever when the start throws", () => {
    const onDone = vi.fn(() => {
      throw new Error("no start");
    });
    render(<GoButton onDone={onDone}>Start</GoButton>);
    // the error is said in the console, and the button comes back
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    fireEvent.click(button());
    expect(said).toHaveBeenCalled();
    said.mockRestore();
    expect(turning()).toBe(false);
    fireEvent.click(button());
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it("holds a slow start until it settles, so it cannot fire twice", async () => {
    let finish = () => {};
    const onDone = vi.fn(() => new Promise<void>((done) => (finish = done)));
    render(<GoButton onDone={onDone}>Start</GoButton>);
    fireEvent.click(button());
    act(() => vi.advanceTimersByTime(GO_RING_MS + 500));
    fireEvent.click(button());
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(turning()).toBe(true);
    await act(async () => finish());
    expect(turning()).toBe(false);
  });

  it("lets go of a start that never settles at the ceiling", () => {
    const onDone = vi.fn(() => new Promise<void>(() => {}));
    render(<GoButton onDone={onDone}>Start</GoButton>);
    fireEvent.click(button());
    act(() => vi.advanceTimersByTime(GO_CEILING_MS));
    expect(turning()).toBe(false);
  });
});

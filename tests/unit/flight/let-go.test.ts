// A small picture's canvas (WorldWindow) gives its graphics context back once nothing draws on it,
// but a canvas drawn on again straight away keeps it: a lost context can never draw again.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepCanvas, letCanvasGo } from "@/lib/flight/gl";

function fakeCanvas() {
  const loseContext = vi.fn();
  const canvas = {
    getContext: () => ({ getExtension: () => ({ loseContext }) }),
  } as unknown as HTMLCanvasElement;
  return { canvas, loseContext };
}

describe("letCanvasGo", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("gives the context back after this turn", () => {
    const { canvas, loseContext } = fakeCanvas();
    letCanvasGo(canvas);
    expect(loseContext).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("keeps it when the same canvas is drawn on again first (an effect run twice)", () => {
    const { canvas, loseContext } = fakeCanvas();
    letCanvasGo(canvas);
    keepCanvas(canvas);
    vi.runAllTimers();
    expect(loseContext).not.toHaveBeenCalled();
  });

  it("gives it back once even if let go twice", () => {
    const { canvas, loseContext } = fakeCanvas();
    letCanvasGo(canvas);
    letCanvasGo(canvas);
    vi.runAllTimers();
    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});

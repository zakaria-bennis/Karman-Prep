// @vitest-environment jsdom
// A portal landscape put away gives its graphics context back at once (PortalFlight's `lose`), and a
// screen that draws on the same spot again gets a new canvas, never the spent one.
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const made: { canvas: HTMLCanvasElement; disposed: boolean }[] = [];

vi.mock("@/lib/flight/engine", () => ({
  Flight: class {
    me: { canvas: HTMLCanvasElement; disposed: boolean };
    constructor(canvas: HTMLCanvasElement) {
      this.me = { canvas, disposed: false };
      made.push(this.me);
    }
    start() {
      return true;
    }
    wake() {}
    park() {}
    dispose() {
      this.me.disposed = true;
    }
  },
}));

import PortalFlight from "@/components/portal/PortalFlight";

const lost = new Set<HTMLCanvasElement>();

beforeEach(() => {
  made.length = 0;
  lost.clear();
  vi.useFakeTimers();
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    const lose = { loseContext: () => lost.add(this) };
    return { getExtension: (name: string) => (name === "WEBGL_lose_context" ? lose : null) };
  } as unknown as HTMLCanvasElement["getContext"];
});

afterEach(() => vi.useRealTimers());

/** Lets the landscape load: it waits for a quiet moment, then for the engine's chunk. */
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
}

describe("PortalFlight", () => {
  it("gives the context back when the screen goes", async () => {
    const view = render(<PortalFlight />);
    await settle();
    expect(made).toHaveLength(1);
    view.unmount();
    expect(made[0].disposed).toBe(true);
    expect(lost.has(made[0].canvas)).toBe(true);
  });

  it("draws on a new canvas, in the same place, after the old one's context was given back", async () => {
    const view = render(<PortalFlight route={[0.3, 0.5]} />);
    await settle();
    const first = made[0].canvas;
    view.rerender(<PortalFlight route={[0.1, 0.2]} />);
    expect(lost.has(first)).toBe(true);
    await settle();
    expect(made).toHaveLength(2);
    const second = made[1].canvas;
    expect(second).not.toBe(first);
    expect(lost.has(second)).toBe(false);
    expect(second.isConnected).toBe(true);
    expect(first.isConnected).toBe(false);
    view.unmount();
    expect(lost.has(second)).toBe(true);
  });

  it("keeps a carried world's context while it waits for the next screen, then gives it back", async () => {
    const view = render(<PortalFlight world carry />);
    await settle();
    const canvas = made[0].canvas;
    view.unmount();
    expect(lost.has(canvas)).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(made[0].disposed).toBe(true);
    expect(lost.has(canvas)).toBe(true);
  });

  it("hands a carried world to the next screen without giving its context back", async () => {
    const first = render(<PortalFlight world carry />);
    await settle();
    const canvas = made[0].canvas;
    first.unmount();
    const next = render(<PortalFlight world carry />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(made).toHaveLength(1);
    expect(canvas.isConnected).toBe(true);
    expect(lost.has(canvas)).toBe(false);
    next.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(lost.has(canvas)).toBe(true);
  });
});

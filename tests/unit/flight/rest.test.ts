// @vitest-environment jsdom
// A quiz's world rests while a question is read and answered (engine `restAfter`, PortalFlight's
// QUIZ_REST_MS): it holds its last frame that long after the page last scrolled, and taps and typing do
// not wake it. The page's own landscape keeps its minute after any touch.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Flight } from "@/lib/flight/engine";

function fakeGl() {
  const answers: Record<string, () => unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getParameter: () => 16,
    isContextLost: () => false,
    getExtension: () => null,
  };
  return new Proxy(
    {},
    {
      get(_, name: string) {
        if (/^[A-Z_0-9]+$/.test(name)) return 0;
        return () => (name in answers ? answers[name]() : {});
      },
    }
  );
}

let clock = 0;
let queued: ((t: number) => void)[] = [];
/** Runs the frames the landscape asks for, one screen frame (16 ms) apart, for `ms`. */
function run(ms: number) {
  const end = clock + ms;
  while (clock < end) {
    clock += 16;
    const now = queued;
    queued = [];
    for (const fn of now) fn(clock);
  }
}

function flight(restAfter?: number) {
  const canvas = document.createElement("canvas");
  const gl = fakeGl();
  canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
  const f = new Flight(canvas, { still: () => false, night: () => false, world: true, restAfter });
  expect(f.start()).toBe(true);
  return f;
}

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  clock = 1000;
  queued = [];
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("requestAnimationFrame", (fn: (t: number) => void) => {
    queued.push(fn);
    return queued.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("restAfter", () => {
  it("a quiz's world stops drawing six seconds after the page last scrolled", () => {
    const f = flight(6000);
    run(5000);
    expect(queued.length).toBe(1);
    run(1500);
    expect(queued.length).toBe(0);
    f.dispose();
  });

  it("taps and typing do not wake it; scrolling does", () => {
    const f = flight(6000);
    run(7000);
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new Event("keydown"));
    expect(queued.length).toBe(0);
    window.dispatchEvent(new Event("scroll"));
    expect(queued.length).toBe(1);
    run(5000);
    expect(queued.length).toBe(1);
    f.dispose();
  });

  it("the page's own landscape still draws for a minute after a tap", () => {
    const f = flight();
    run(7000);
    expect(queued.length).toBe(1);
    run(60_000);
    expect(queued.length).toBe(0);
    window.dispatchEvent(new Event("pointerdown"));
    expect(queued.length).toBe(1);
    f.dispose();
  });
});

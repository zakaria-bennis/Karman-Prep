// @vitest-environment jsdom
// The landscape gives back what it made on the graphics card the moment it is done
// (src/lib/flight/engine.ts, free()), and a parked one no longer keeps the page's landscape still.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Flight } from "@/lib/flight/engine";
import { behind } from "@/lib/flight/hold";

/** A stand-in graphics context: every call succeeds, and each object it makes is a fresh one. */
function fakeGl() {
  const calls: Record<string, unknown[][]> = {};
  const answers: Record<string, (...a: unknown[]) => unknown> = {
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getAttribLocation: () => 0,
    getParameter: () => 16,
    isContextLost: () => false,
    getExtension: () => null,
  };
  const gl = new Proxy(
    {},
    {
      get(_, name: string) {
        if (/^[A-Z_0-9]+$/.test(name)) return 0;
        return (...args: unknown[]) => {
          (calls[name] ??= []).push(args);
          return name in answers ? answers[name](...args) : {};
        };
      },
    }
  );
  return { gl, calls };
}

function flight(options: Partial<ConstructorParameters<typeof Flight>[1]> = {}) {
  const canvas = document.createElement("canvas");
  const { gl, calls } = fakeGl();
  canvas.getContext = (() => gl) as unknown as HTMLCanvasElement["getContext"];
  const f = new Flight(canvas, { still: () => true, night: () => false, ...options });
  return { f, calls };
}

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => vi.restoreAllMocks());

describe("dispose", () => {
  it("deletes the program, the buffer and the textures it made", () => {
    const { f, calls } = flight();
    expect(f.start()).toBe(true);
    const prog = calls.createProgram.length;
    f.dispose();
    expect(calls.deleteProgram?.length).toBe(prog);
    expect(calls.deleteBuffer?.length).toBe(1);
    expect(calls.deleteTexture?.length).toBeGreaterThanOrEqual(1);
  });

  it("deletes the world's land table and photographs too", () => {
    const { f, calls } = flight({ world: true });
    expect(f.start()).toBe(true);
    const made = calls.createTexture.length;
    f.dispose();
    expect(calls.deleteTexture.length).toBe(made);
  });
});

describe("park", () => {
  it("a parked quiz world no longer keeps the page's landscape still", () => {
    const { f } = flight({ front: true });
    f.start();
    expect(behind("page")).toBe(true);
    f.park(true);
    expect(behind("page")).toBe(false);
    f.park(false);
    expect(behind("page")).toBe(true);
    f.dispose();
    expect(behind("page")).toBe(false);
  });

  it("a small picture holds the quiz world behind it until it goes", () => {
    const world = flight({ front: true }).f;
    const picture = flight({ keep: false }).f;
    world.start();
    picture.start();
    expect(behind("front")).toBe(true);
    picture.dispose();
    expect(behind("front")).toBe(false);
    world.dispose();
  });
});

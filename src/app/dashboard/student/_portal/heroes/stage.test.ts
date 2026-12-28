// @vitest-environment jsdom
// The Library's scene is not drawn on a computer that only pretends to have a graphics card: there each picture held
// the whole page for seconds (2026-12-26).
import { beforeEach, expect, it, vi } from "vitest";

const card = vi.hoisted(() => ({ name: "", lost: vi.fn() }));
vi.mock("three", async (real) => ({
  ...(await real<typeof import("three")>()),
  WebGLRenderer: class {
    domElement = document.createElement("canvas");
    debug = {};
    setPixelRatio() {}
    dispose() {}
    forceContextLoss = card.lost;
    getContext = () => ({ getExtension: () => null, RENDERER: 1, getParameter: () => card.name });
  },
  PMREMGenerator: class {
    fromScene = () => ({ texture: null });
    dispose() {}
  },
}));
const { createStage } = await import("./stage");

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  sessionStorage.clear();
  card.lost.mockClear();
});

it("gives up at once with no graphics card, and leaves nothing on the page", () => {
  const box = document.createElement("div");
  card.name = "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)";
  expect(() => createStage(box, false)).toThrow("no graphics card");
  expect(box.childElementCount).toBe(0);
  expect(card.lost).toHaveBeenCalledOnce();
  // a script that photographs the scene asks for it all the same
  sessionStorage.setItem("karman:valley-soft", "1");
  expect(() => createStage(box, false)).not.toThrow();
});

it("draws with a real one, however small", () => {
  const box = document.createElement("div");
  card.name = "Mali-G52";
  createStage(box, false);
  expect(box.querySelector("canvas")).toBeTruthy();
});

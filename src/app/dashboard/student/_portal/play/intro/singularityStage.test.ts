// @vitest-environment jsdom
// The stage of the last question's transition: made ahead once, handed over once, and let go when nobody comes for it.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const kit = vi.hoisted(() => ({ made: [] as { lost: boolean; disposed: number }[] }));
vi.mock("@/lib/painting/motion", () => ({ prefersStill: () => false }));
vi.mock("./introKit", async (real) => {
  const THREE = await import("three");
  return {
    ...(await real<typeof import("./introKit")>()),
    stageOn: async (canvas: HTMLCanvasElement) => {
      const one = { lost: false, disposed: 0 };
      kit.made.push(one);
      return {
        THREE,
        canvas,
        W: 390,
        H: 844,
        dpr: 2,
        scene: new THREE.Scene(),
        camera: new THREE.OrthographicCamera(),
        renderer: {
          compileAsync: async () => {},
          render: () => {},
          dispose: () => void one.disposed++,
          getContext: () => ({ isContextLost: () => one.lost }),
        },
      };
    },
  };
});

let stages: typeof import("./singularityStage");
beforeEach(async () => {
  vi.resetModules();
  kit.made = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as never);
  // every moment is a quiet one
  vi.stubGlobal("requestIdleCallback", (go: () => void) => setTimeout(go));
  stages = await import("./singularityStage");
});
afterEach(() => vi.unstubAllGlobals());
const settled = () => new Promise((go) => setTimeout(go, 60));

it("hands over the one made ready, and makes none while it plays", async () => {
  stages.readyStage();
  stages.readyStage();
  await settled();
  const made = await stages.takeStage();
  expect(made).not.toBeNull();
  stages.readyStage();
  await settled();
  expect(kit.made).toHaveLength(1);
  expect(kit.made[0].disposed).toBe(0);
  stages.dropStage(made!);
  expect(kit.made[0].disposed).toBe(1);
});

it("makes one at once where none is ready", async () => {
  expect(await stages.takeStage()).not.toBeNull();
  expect(kit.made).toHaveLength(1);
});

it("lets go of one that nobody came for, and of none that is already playing", async () => {
  const drop = stages.readyStage();
  await settled();
  drop();
  await settled();
  expect(kit.made[0].disposed).toBe(1);
  const again = stages.readyStage();
  const made = await stages.takeStage();
  again();
  await settled();
  expect(made).not.toBeNull();
  expect(kit.made[1].disposed).toBe(0);
});

it("makes a new one when the phone has taken it away, or has been turned", async () => {
  stages.readyStage();
  await settled();
  kit.made[0].lost = true;
  stages.dropStage((await stages.takeStage())!);
  expect(kit.made.map((m) => m.disposed)).toEqual([1, 1]);
  stages.readyStage();
  await settled();
  vi.stubGlobal("innerWidth", window.innerWidth + 200);
  expect(await stages.takeStage()).not.toBeNull();
  await settled();
  expect(kit.made.map((m) => m.disposed)).toEqual([1, 1, 1, 0]);
});

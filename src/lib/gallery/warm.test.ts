import { Object3D, PerspectiveCamera, type WebGLRenderer } from "three";
import { describe, expect, it, vi } from "vitest";
import { Warmer, oneByOne } from "./warm";

/** A graphics card, with one program for every material, that is through with a picture when told so. */
function card() {
  const drawn: Object3D[] = [];
  let through = false;
  const gl = {
    SYNC_STATUS: 1,
    UNSIGNALED: 2,
    SYNC_GPU_COMMANDS_COMPLETE: 3,
    fenceSync: () => ({}),
    deleteSync: () => {},
    getSyncParameter: () => (through ? 4 : 2),
    isContextLost: () => false,
    flush: () => {},
  };
  const renderer = {
    getContext: () => gl,
    setRenderTarget: () => {},
    properties: { get: (material: object) => ({ currentProgram: material }) },
    render: (part: Object3D) => {
      expect(part.visible).toBe(true);
      drawn.push(part);
      through = false;
    },
  } as unknown as WebGLRenderer;
  return { drawn, warmer: new Warmer(renderer), ready: () => (through = true) };
}
const coat = (material = {}) => ({
  part: Object.assign(new Object3D(), { material }),
  target: null,
  camera: new PerspectiveCamera(),
});

describe("the first pictures of an exhibit", () => {
  it("are drawn one at a time, each when the card is through with the last", async () => {
    const { drawn, warmer, ready } = card();
    const hidden = coat();
    hidden.part.visible = false;
    let done = false;
    void warmer.heat([hidden, coat()]).then(() => (done = true));
    warmer.step();
    warmer.step();
    expect(drawn).toHaveLength(1);
    expect(hidden.part.visible).toBe(false);
    ready();
    warmer.step();
    expect(drawn).toHaveLength(2);
    await Promise.resolve();
    expect(done).toBe(false);
    ready();
    warmer.step();
    await Promise.resolve();
    expect(done).toBe(true);
    expect(warmer.busy).toBe(false);
  });

  it("are drawn together where they share a program", () => {
    const { drawn, warmer, ready } = card();
    const [wood, steel] = [{}, {}];
    void warmer.heat([coat(wood), coat(wood), coat(wood), coat(steel), coat(steel)]);
    warmer.step();
    expect(drawn).toHaveLength(1);
    ready();
    warmer.step();
    expect(drawn).toHaveLength(4);
    ready();
    warmer.step();
    expect(drawn).toHaveLength(5);
  });

  it("wait while the visitor is on the way", async () => {
    const { drawn, warmer } = card();
    let calm = false;
    warmer.rest(false);
    void warmer.heat([coat()]);
    void warmer.calm().then(() => (calm = true));
    warmer.step();
    await Promise.resolve();
    expect(drawn).toHaveLength(0);
    expect(calm).toBe(false);
    warmer.rest(true);
    warmer.step();
    await Promise.resolve();
    expect(drawn).toHaveLength(1);
    expect(calm).toBe(true);
  });

  it("hold nobody up once the museum is gone", async () => {
    const { warmer } = card();
    warmer.rest(false);
    const all = Promise.all([warmer.heat([coat()]), warmer.calm()]);
    warmer.dispose();
    await all;
    expect(warmer.busy).toBe(false);
  });
});

it("sends one thing at a time, with room in between", async () => {
  vi.useFakeTimers();
  const sent: number[] = [];
  const turn = oneByOne();
  const from = Date.now();
  for (let i = 0; i < 3; i++) void turn().then(() => sent.push(Date.now() - from));
  await vi.advanceTimersByTimeAsync(100);
  expect(sent).toEqual([20, 40, 60]);
  vi.useRealTimers();
});

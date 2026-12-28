// @vitest-environment jsdom
// The Library's book is printed on a second thread; without one, or if it fails, it is drawn here all the same.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LATER, SEEN, startPress, type Printed } from "./press";

const drawn = vi.hoisted(() => ({ here: [] as unknown[] }));
vi.mock("./pageArt", async (real) => ({
  ...(await real<typeof import("./pageArt")>()),
  drawPage: (_: unknown, n: number) => void drawn.here.push(n),
}));
vi.mock("./coverArt", async (real) => ({
  ...(await real<typeof import("./coverArt")>()),
  drawCover: (face: string) => (drawn.here.push(face), []),
}));

class Thread {
  static last: Thread;
  onmessage: ((e: { data: Printed | null }) => void) | null = null;
  onerror: (() => void) | null = null;
  asked: unknown;
  ended = false;
  constructor() {
    Thread.last = this;
  }
  postMessage(jobs: unknown) {
    this.asked = jobs;
  }
  terminate() {
    this.ended = true;
  }
  sends(job: Printed["job"]) {
    const picture = { close: vi.fn() } as unknown as ImageBitmap;
    this.onmessage?.({ data: { job, pictures: [picture] } });
    return picture;
  }
}

beforeEach(() => {
  drawn.here = [];
  vi.stubGlobal("Worker", Thread);
  vi.stubGlobal("OffscreenCanvas", class {});
  HTMLCanvasElement.prototype.getContext = (() => ({})) as never;
});
afterEach(() => vi.unstubAllGlobals());

it("asks first for the pages seen first, and draws none of it here", async () => {
  const press = startPress();
  expect(Thread.last.asked).toEqual([...SEEN, ...LATER, "front", "back", "spine"]);
  const page = press.get(0);
  const picture = Thread.last.sends(0);
  expect(await page).toEqual([picture]);
  expect(drawn.here).toEqual([]);
});

it("draws here what is needed at once, and throws away the late copy", () => {
  const press = startPress();
  press.now("front");
  expect(drawn.here).toEqual(["front"]);
  expect(Thread.last.sends("front").close).toHaveBeenCalledOnce();
});

it("draws here what a failed thread, or none at all, leaves undone", async () => {
  const waited = startPress().get(3);
  Thread.last.onerror?.();
  expect(await waited).toHaveLength(1);
  expect(Thread.last.ended).toBe(true);
  vi.stubGlobal("OffscreenCanvas", undefined);
  await startPress().get(5);
  expect(drawn.here).toEqual([3, 5]);
});

it("gives the memory back when the scene goes, and draws nothing more", async () => {
  const press = startPress();
  const kept = Thread.last.sends(0);
  const waited = press.get(3);
  press.stop();
  expect(await waited).toBeNull();
  expect(kept.close).toHaveBeenCalledOnce();
  expect(Thread.last.ended).toBe(true);
  expect(drawn.here).toEqual([]);
});

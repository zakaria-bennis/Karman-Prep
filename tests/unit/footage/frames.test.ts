import { describe, expect, it } from "vitest";
import {
  COUNTS,
  KEY_EVERY,
  STILLS,
  WINDOW,
  frameAt,
  frameUrl,
  keep,
  loadOrder,
  nearestLoaded,
  nextFrame,
  AHEAD,
  BEHIND,
  sizeFor,
} from "@/lib/footage/frames";

describe("the film's download order", () => {
  it("fetches the first and last frame before anything else", () => {
    const order = loadOrder(150);
    expect(order.slice(0, 2)).toEqual([0, 149]);
  });

  it("fetches every frame exactly once", () => {
    for (const n of [COUNTS.dark, COUNTS.light, 1, 2, 17]) {
      const order = loadOrder(n);
      expect(order).toHaveLength(n);
      expect(new Set(order).size).toBe(n);
      expect(Math.min(...order)).toBe(0);
      expect(Math.max(...order)).toBe(n - 1);
    }
  });

  it("spreads the first frames across the whole descent, coarse to fine", () => {
    const first = loadOrder(150).slice(0, 12);
    // after the two ends, every 16th frame: a fast scroll lands near one from the first seconds
    expect(first.slice(2)).toEqual([16, 32, 48, 64, 80, 96, 112, 128, 144, 8]);
  });
});

describe("which frame downloads next", () => {
  const order = loadOrder(480);

  it("starts at the camera and runs ahead of it, the way it is moving", () => {
    const asked = new Uint8Array(480);
    const got: number[] = [];
    for (let k = 0; k < 6; k++) {
      const i = nextFrame(asked, 100, 1, order);
      asked[i] = 1;
      got.push(i);
    }
    expect(got).toEqual([100, 101, 99, 102, 98, 103]);
  });

  it("runs the other way when the camera goes back up the page", () => {
    const asked = new Uint8Array(480);
    asked[100] = 1;
    expect(nextFrame(asked, 100, -1, order)).toBe(99);
  });

  it("fills the window ahead before anything far away, then goes coarse to fine", () => {
    const asked = new Uint8Array(480);
    for (let i = 100 - BEHIND; i <= 100 + AHEAD; i++) asked[i] = 1;
    expect(nextFrame(asked, 100, 1, order)).toBe(0);
    asked[0] = 1;
    expect(nextFrame(asked, 100, 1, order)).toBe(479);
  });

  it("is -1 once every frame has been asked for", () => {
    expect(nextFrame(new Uint8Array(480).fill(1), 10, 1, order)).toBe(-1);
  });
});

describe("the nearest frame that has arrived", () => {
  it("is the wanted frame when it is in", () => {
    const loaded = [1, 1, 1];
    expect(nearestLoaded(loaded, 1)).toBe(1);
  });

  it("looks back before it looks ahead", () => {
    const loaded = [1, undefined, undefined, 1];
    expect(nearestLoaded(loaded, 1)).toBe(0);
    expect(nearestLoaded(loaded, 2)).toBe(3);
  });

  it("is -1 when nothing has arrived", () => {
    expect(nearestLoaded(new Array(10), 4)).toBe(-1);
  });
});

describe("the still moments for reduced motion", () => {
  it("are four points inside the descent, in order, ending in the valley", () => {
    for (const mode of ["dark", "light"] as const) {
      const s = STILLS[mode];
      expect(s).toHaveLength(4);
      expect([...s].sort((a, b) => a - b)).toEqual(s);
      expect(s.every((x) => x >= 0 && x <= 1)).toBe(true);
      expect(s.at(-1)).toBe(1);
      expect(frameAt(mode, s.at(-1)!)).toBe(COUNTS[mode] - 1);
    }
  });
});

describe("which frames a screen gets", () => {
  it("gives a phone held upright the upright frames", () => {
    expect(sizeFor(390, 844)).toBe("phone");
  });

  it("gives a computer and an upright tablet the wide frames", () => {
    expect(sizeFor(1440, 900)).toBe("desktop");
    expect(sizeFor(820, 1180)).toBe("desktop");
  });

  it("serves frames from this cut's own folder under /footage, numbered from 0001", () => {
    expect(frameUrl("dark", "phone", 0)).toMatch(/^\/footage\/[\w-]+\/dark-phone\/0001\.webp$/);
    expect(frameUrl("light", "desktop", COUNTS.light - 1)).toMatch(
      new RegExp(`/light-desktop/${String(COUNTS.light).padStart(4, "0")}\\.webp$`)
    );
  });
});

describe("which decoded frames stay", () => {
  it("keeps the frames near the camera, the key frames and the ends, and lets the rest go", () => {
    const count = 480;
    const kept = Array.from({ length: count }, (_, i) => i).filter((i) => keep(i, 200, count));
    for (let i = 200 - WINDOW; i <= 200 + WINDOW; i++) expect(kept).toContain(i);
    expect(kept).toContain(0);
    expect(kept).toContain(KEY_EVERY * 2);
    expect(kept).toContain(count - 1);
    expect(kept).not.toContain(200 + WINDOW + 1);
    expect(kept).not.toContain(40);
    // about a tenth of the film, not all of it
    expect(kept.length).toBeLessThan(count / 8);
  });
});

import { describe, expect, it } from "vitest";
import {
  COUNTS,
  KEY_EVERY,
  STILLS,
  frameAt,
  frameUrl,
  keep,
  loadOrder,
  nearestLoaded,
  nextFrame,
  AHEAD,
  BEHIND,
  AHEAD_KEEP,
  BEHIND_KEEP,
  FIRST_SHOT,
  decodeOrder,
  homeFilmAt,
  sizeFor,
  standIn,
  stepToward,
  nextShown,
  stepsFor,
  STEP_MAX,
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
    for (let i = 200 - BEHIND_KEEP; i <= 200 + AHEAD_KEEP; i++) expect(kept).toContain(i);
    expect(kept).toContain(0);
    expect(kept).toContain(KEY_EVERY * 2);
    expect(kept).toContain(count - 1);
    expect(kept).not.toContain(200 + AHEAD_KEEP + 1);
    expect(kept).not.toContain(200 - BEHIND_KEEP - 1);
    expect(kept).not.toContain(40);
    // about a tenth of the film, not all of it
    expect(kept.length).toBeLessThan(count / 8);
  });
});

describe("a frame not decoded yet", () => {
  const decoded = (...at: number[]) => {
    const d: (true | undefined)[] = [];
    for (const i of at) d[i] = true;
    return d;
  };
  it("draws the wanted frame when it is decoded", () => {
    expect(standIn(decoded(10, 30), 30, 10)).toBe(30);
  });
  it("steps to the nearest decoded frame on the way from the one on screen", () => {
    expect(standIn(decoded(10, 14, 20), 30, 10)).toBe(20);
    expect(standIn(decoded(10, 4, 0), 2, 10)).toBe(4);
  });
  it("holds the one on screen rather than jump to a frame further off", () => {
    // key frames 0 and 48 are decoded; on screen 30, wanted 40: hold 30, never jump to 48
    expect(standIn(decoded(0, 30, 48), 40, 30)).toBe(30);
  });
  it("with nothing on screen yet, takes the nearest decoded frame", () => {
    expect(standIn(decoded(0, 48), 40, -1)).toBe(48);
  });
});

describe("decoding near the camera", () => {
  it("keeps more frames ahead of the camera than behind it", () => {
    expect(keep(200 + AHEAD_KEEP, 200, 480, 1)).toBe(true);
    expect(keep(200 - BEHIND_KEEP - 1, 200, 480, 1)).toBe(false);
    expect(keep(200 - AHEAD_KEEP, 200, 480, -1)).toBe(true);
    expect(keep(200 + BEHIND_KEEP + 1, 200, 480, -1)).toBe(false);
  });
  it("decodes the camera's own frame first, then outwards, ahead first", () => {
    expect(decodeOrder(100, 480, 1).slice(0, 5)).toEqual([100, 101, 99, 102, 98]);
    expect(decodeOrder(100, 480, -1).slice(0, 3)).toEqual([100, 99, 101]);
    // at the top, going up: nothing ahead, only the frames behind (below) it
    expect(decodeOrder(0, 480, -1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe("the home page's pace", () => {
  it("runs the first shot by the hero's second screen, then the rest evenly, ending at the end", () => {
    for (const mode of ["dark", "light"] as const) {
      const { from, page, film } = FIRST_SHOT[mode];
      expect(homeFilmAt(mode, 0)).toBe(from);
      expect(homeFilmAt(mode, page)).toBeCloseTo(film);
      expect(homeFilmAt(mode, 1)).toBeCloseTo(1);
      // the first shot ends at the first join: its own frame count over the film's
      expect(film).toBeCloseTo(mode === "dark" ? 192 / COUNTS.dark : 125 / COUNTS.light, 2);
    }
  });
  it("never runs backwards", () => {
    let last = -1;
    for (let p = 0; p <= 1.0001; p += 0.01) {
      const f = homeFilmAt("dark", p);
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
  });
});

describe("a late frame", () => {
  it("is reached in steps of at most STEP_MAX frames a paint, either way", () => {
    expect(stepToward(10, 12)).toBe(12);
    expect(stepToward(10, 58)).toBe(10 + STEP_MAX);
    expect(stepToward(58, 10)).toBe(58 - STEP_MAX);
  });
});

describe("the frame drawn next", () => {
  const decoded = (...at: number[]) => {
    const d: (number | undefined)[] = [];
    for (const i of at) d[i] = 1;
    return d;
  };
  it("steps on through decoded frames, STEP_MAX at a time", () => {
    const all = decoded(...Array.from({ length: 200 }, (_, i) => i));
    expect(nextShown(all, 150, 0)).toBe(STEP_MAX);
  });
  it("never sticks when nothing within reach is decoded", () => {
    expect(nextShown(decoded(0, 140, 150), 150, 0)).toBe(150);
    expect(nextShown(decoded(0, 140), 150, 0)).toBe(140);
  });
  it("goes straight there for a still", () => {
    expect(nextShown(decoded(0, 1, 2, 150), 150, 0, true)).toBe(150);
  });
});

describe("the inlined first picture", () => {
  it("is the home film's first frame, from this cut", async () => {
    const { PLACEHOLDER_FRAME, PLACEHOLDER_CUT } =
      await import("../../../src/lib/footage/placeholders");
    const manifest = (await import("../../../public/footage/manifest.json")).default;
    expect(PLACEHOLDER_CUT).toBe(manifest.cut);
    for (const m of ["dark", "light"] as const)
      expect(PLACEHOLDER_FRAME[m]).toBe(frameAt(m, homeFilmAt(m, 0)));
  });
});

describe("the step cap over time", () => {
  it("is STEP_MAX a sixtieth of a second, whatever the paint rate", () => {
    expect(stepsFor(1000 / 60)).toBe(STEP_MAX);
    expect(stepsFor(125)).toBe(Math.round(STEP_MAX * 7.5));
    expect(stepsFor(1)).toBe(1);
  });
});

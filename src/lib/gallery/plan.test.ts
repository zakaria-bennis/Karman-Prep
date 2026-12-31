import { existsSync } from "node:fs";
import { BufferAttribute, BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { shorter } from "./files";
import {
  BAY,
  CUT,
  FLOOR_ABOVE,
  FLUNG,
  QUICK,
  RADIUS,
  SHORT,
  STOPS,
  WORKS,
  begun,
  follow,
  landed,
  landing,
  lap,
  lid,
  risen,
  rising,
  spoken,
  stand,
  stride,
  type Pose,
  type Room,
} from "./plan";

const ROOM: Room = [0.12, 0.44];
const SCREENS = [390 / 664, 390 / 844, 820 / 1180, 1024 / 900, 1440 / 900, 2560 / 1080];

describe("the round hall", () => {
  it("comes round to the opening's own bay after the last work", () => {
    expect([lap(-1), lap(STOPS), lap(STOPS + 2)]).toEqual([WORKS.length, 0, 2]);
    for (const aspect of SCREENS)
      WORKS.forEach((_, i) => {
        const { turn, bay } = stand(i + 1, aspect, ROOM);
        expect(bay).toBe(aspect < 1.12 ? SHORT : BAY);
        expect(Math.abs(turn - (i + 1) * bay)).toBeLessThan(bay / 4);
      });
  });

  it("lets the next exhibit look in at the edge of a phone, and shows all of the one in front", () => {
    /* half a frame with its painting, in meters */
    const frame = 1.13;
    for (const aspect of SCREENS.filter((a) => a < 1.12)) {
      const { turn, tall, out, bay } = stand(3, aspect, ROOM);
      const half = tall * out * aspect;
      const middle = (turn - 3 * bay) * RADIUS;
      expect(middle + half).toBeGreaterThan(bay * RADIUS - frame + 0.12);
      expect(half - middle).toBeGreaterThan(1.5);
      /* the wall goes by less than a screen, so one swipe is enough for all of it */
      expect(stride(aspect, ROOM)).toBeCloseTo((bay * RADIUS) / (2 * half), 6);
      expect(stride(aspect, ROOM)).toBeLessThan(0.85);
    }
    expect((BAY - SHORT) * RADIUS).toBeCloseTo(CUT.to - CUT.from, 6);
  });

  it("settles in about half a second on a phone", () => {
    for (const [rate, long] of [
      [FLUNG, 0.5],
      [QUICK, 0.62],
    ]) {
      let [p, v, t] = [2, 0, 0];
      while (p < 2.95) {
        [p, v] = follow(p, v, 3, 1 / 60, rate);
        t += 1 / 60;
      }
      expect(t).toBeGreaterThan(0.3);
      expect(t).toBeLessThan(long + 0.05);
    }
  });

  it("goes on evenly where a finger pulls past either end", () => {
    for (const aspect of SCREENS)
      for (const [end, past] of [
        [0, -0.1],
        [WORKS.length, WORKS.length + 0.1],
      ]) {
        const [a, b] = [stand(end, aspect, ROOM), stand(past, aspect, ROOM)];
        expect(Math.abs(b.turn - a.turn)).toBeLessThan(0.05);
        expect({ ...b, turn: 0 }).toEqual({ ...a, turn: 0 });
      }
  });

  it("makes a step in about a second, softly, at any frame rate, and never past the exhibit", () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 24]) {
      let [p, v, t] = [2, 0, 0];
      let near = 0;
      while (p !== 3 && t < 4) {
        const was = p;
        [p, v] = follow(p, v, 3, dt);
        t += dt;
        expect(p).toBeGreaterThanOrEqual(was);
        expect(p).toBeLessThanOrEqual(3);
        if (!near && p > 2.9) near = t;
      }
      expect(near).toBeGreaterThan(0.7);
      expect(near).toBeLessThan(1);
      expect(t).toBeLessThan(2.6);
    }
  });

  it("never jumps, never turns fast and always looks ahead or at the wall", () => {
    for (const aspect of SCREENS) {
      let last = stand(0, aspect, ROOM);
      for (let p = 0.01; p <= WORKS.length; p += 0.01) {
        const now = stand(p, aspect, ROOM);
        expect(now.turn).toBeGreaterThan(last.turn);
        expect(now.turn - last.turn).toBeLessThan(0.0045);
        expect(Math.abs(now.yaw - last.yaw)).toBeLessThan(0.02);
        expect(Math.abs(now.tall / last.tall - 1)).toBeLessThan(0.02);
        last = now;
      }
    }
  });

  it("shows one stop's words at a time", () => {
    for (let p = 0; p <= WORKS.length; p += 0.05) {
      const shown = [...Array(STOPS).keys()].map((k) => spoken(k, p)).filter((v) => v > 0.5);
      expect(shown.length).toBeLessThanOrEqual(1);
    }
    WORKS.forEach((_, i) => expect(spoken(i + 1, i + 1)).toBe(1));
  });
});

describe("a phone's short bay", () => {
  /* a strip of the round wall, 50 steps long and one high, in the files' own numbers */
  const [mid, half]: [number, number, number][] = [
    [1.1, 2, 0.5],
    [2.6, 2, 1],
  ];
  const at = Array.from({ length: 51 }, (_, i) => -1.4 + i * 0.1);
  const spots = at.flatMap((x) =>
    [0, 4].flatMap((y) =>
      [Math.sin(x / RADIUS) * RADIUS, y, RADIUS - Math.cos(x / RADIUS) * RADIUS]
        .map((v, k) => Math.round(((v - mid[k]) / half[k]) * 32767))
        .concat(0)
    )
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Int16Array(spots), 4, true));
  geometry.setIndex(at.slice(1).flatMap((_, i) => [0, 2, 1, 1, 2, 3].map((k) => i * 2 + k)));
  const { geometry: g, bare } = shorter({ geometry, mid, half, bare: 90 });

  it("ends where the next one begins, on the same round wall, with no hole and nothing twice", () => {
    const p = g.attributes.position;
    const along: number[] = [];
    let area = 0;
    const point = (i: number) => {
      const [x, y, z] = [0, 1, 2].map((k) => p.getComponent(i, k) * half[k] + mid[k]);
      expect(Math.hypot(x, RADIUS - z)).toBeCloseTo(RADIUS, 2);
      return [Math.atan2(x, RADIUS - z) * RADIUS, y];
    };
    const index = [...g.index!.array];
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => point(index[i + k]));
      along.push(a[0], b[0], c[0]);
      area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    }
    expect(Math.min(...along)).toBeCloseTo(-1.4, 2);
    expect(Math.max(...along)).toBeCloseTo(-1.4 + SHORT * RADIUS, 2);
    expect(area).toBeCloseTo(4 * SHORT * RADIUS, 1);
  });

  it("keeps what is wall and what is frame apart", () => {
    /* the first 15 steps of the strip are wall: nothing of them is cut */
    expect(bare).toBe(90);
  });
});

describe("through the ceiling", () => {
  const everywhere = (check: (pose: Pose) => void) => {
    for (const aspect of SCREENS)
      for (const p of [0, 1, 3.4, WORKS.length - 1, WORKS.length]) check(stand(p, aspect, ROOM));
  };

  it("begins with the page filling the picture, and it is gone before the visitor is under the ceiling", () => {
    everywhere((pose) => {
      expect(lid(landing(0, pose))).toBeCloseTo(1, 6);
      expect(lid(rising(risen(pose), pose))).toBeCloseTo(1, 6);
      expect(landing(0, pose).y).toBeGreaterThan(FLOOR_ABOVE);
      expect(lid({ ...pose, y: 4.02 })).toBe(0);
      expect(lid(pose)).toBe(0);
    });
  });

  it("takes over from a page that has begun to rise, wherever it is", () => {
    everywhere((pose) => {
      for (const up of [0, 0.02, 0.06])
        expect(lid(landing(begun(up, pose), pose))).toBeCloseTo(1 - up, 6);
    });
  });

  it("stands exactly where the walk goes on, looking the same way all along", () => {
    everywhere((pose) => {
      expect(landing(landed(pose), pose).y).toBeCloseTo(pose.y, 6);
      expect(rising(0, pose).y).toBeCloseTo(pose.y, 6);
      for (const move of [landing, rising])
        for (let t = 0; t <= 2; t += 0.1) expect({ ...move(t, pose), y: pose.y }).toEqual(pose);
    });
  });

  it("is quick, never goes through the floor and never jumps", () => {
    everywhere((pose) => {
      expect(landed(pose)).toBeLessThan(1.8);
      expect(risen(pose)).toBeLessThan(1.4);
      for (const move of [landing, rising]) {
        let last = move(0, pose).y;
        let edge = lid(move(0, pose));
        for (let t = 0.01; t <= 2; t += 0.01) {
          const { y } = move(t, pose);
          const now = lid({ ...pose, y });
          expect(y).toBeGreaterThan(1.1);
          /* a jump of this height leaves the floor at some ten meters a second */
          expect(Math.abs(y - last)).toBeLessThan(0.13);
          expect(Math.abs(now - edge)).toBeLessThan(0.05);
          [last, edge] = [y, now];
        }
      }
    });
  });
});

/* A visitor whose device cannot draw the hall sees these instead. Made with: page.mjs stills (scripts/dev/museum). */
describe("the photographs of the exhibits", () => {
  it("are there for every study, by day and by night", () => {
    const names = WORKS.flatMap((key) => ["day", "dusk"].map((hour) => `still-${key}-${hour}`));
    expect(names.filter((name) => !existsSync(`public/gallery/${name}.webp`))).toEqual([]);
  });
});

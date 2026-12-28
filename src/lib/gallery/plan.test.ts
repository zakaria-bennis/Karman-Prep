import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BAY,
  FLOOR_ABOVE,
  STOPS,
  WORKS,
  apart,
  begun,
  follow,
  landed,
  landing,
  lap,
  lid,
  nearest,
  risen,
  rising,
  spoken,
  stand,
  type Pose,
  type Room,
} from "./plan";

const ROOM: Room = [0.12, 0.44];
const SCREENS = [390 / 664, 390 / 844, 820 / 1180, 1024 / 900, 1440 / 900, 2560 / 1080];

describe("the round hall", () => {
  it("has no end: every lap is the same", () => {
    for (const aspect of SCREENS)
      for (const p of [0, 0.4, 3, 7.7, 8.5]) {
        const a = stand(p, aspect, ROOM);
        const b = stand(p + 3 * STOPS, aspect, ROOM);
        expect(b.turn - a.turn).toBeCloseTo(3 * STOPS * BAY, 9);
        expect(b.yaw).toBeCloseTo(a.yaw, 9);
        expect(b.tall).toBeCloseTo(a.tall, 9);
      }
    expect(lap(STOPS)).toBe(0);
  });

  it("goes to a stop the short way round, and never to before the opening", () => {
    expect(apart(8.5, 0)).toBeCloseTo(-0.5);
    expect(nearest(STOPS, 8)).toBe(STOPS + 8);
    expect(nearest(STOPS + 8.2, 1)).toBe(2 * STOPS + 1);
    expect(nearest(STOPS + 3.4, 3)).toBe(STOPS + 3);
    expect(nearest(0, 8)).toBe(8);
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
      for (let p = 0.01; p <= STOPS + 1; p += 0.01) {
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
    for (let p = 0; p < STOPS; p += 0.05) {
      const shown = [...Array(STOPS).keys()].map((k) => spoken(k, p)).filter((v) => v > 0.5);
      expect(shown.length).toBeLessThanOrEqual(1);
    }
    WORKS.forEach((_, i) => expect(spoken(i + 1, i + 1)).toBe(1));
  });
});

describe("through the ceiling", () => {
  const everywhere = (check: (pose: Pose) => void) => {
    for (const aspect of SCREENS) for (const p of [0, 1, 3.4, 7, 8]) check(stand(p, aspect, ROOM));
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

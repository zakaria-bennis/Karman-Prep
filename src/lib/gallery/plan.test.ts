import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BAY,
  HOME,
  MEND,
  type Pose,
  ROOF,
  type Room,
  STOPS,
  WEEK,
  WORKS,
  apart,
  landed,
  landing,
  lap,
  mending,
  nearest,
  risen,
  rising,
  spoken,
  stand,
  walked,
} from "./plan";

const ROOM: Room = [0.12, 0.44];
const SCREENS = [390 / 664, 390 / 844, 820 / 1180, 1024 / 900, 1440 / 900, 2560 / 1080];

describe("the round hall", () => {
  it("has no end: every lap is the same", () => {
    for (const aspect of SCREENS)
      for (const p of [0, 0.4, 3, 7.7, 9.5]) {
        const a = stand(p, aspect, ROOM);
        const b = stand(p + 3 * STOPS, aspect, ROOM);
        expect(b.turn - a.turn).toBeCloseTo(3 * STOPS * BAY, 9);
        expect(b.yaw).toBeCloseTo(a.yaw, 9);
        expect(b.tall).toBeCloseTo(a.tall, 9);
      }
    expect(lap(-1)).toBe(WEEK);
    expect(HOME % STOPS).toBe(0);
  });

  it("goes to a stop the short way round", () => {
    expect(apart(9.5, 0)).toBeCloseTo(-0.5);
    expect(nearest(HOME, WEEK)).toBe(HOME - 1);
    expect(nearest(HOME + 9.2, 1)).toBe(HOME + 11);
    expect(nearest(HOME + 3.4, 3)).toBe(HOME + 3);
  });

  it("always follows the scroll: never held, never moving by itself, only a little slower at a work", () => {
    let last = walked(-0.01);
    for (let s = 0; s < STOPS; s += 0.01) {
      const pace = (walked(s) - last) / 0.01;
      expect(pace).toBeGreaterThan(0.38);
      expect(pace).toBeLessThan(1.62);
      last = walked(s);
    }
    for (let k = 0; k <= STOPS; k++) expect(walked(k)).toBeCloseTo(k, 9);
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

describe("through the roof", () => {
  const everywhere = (check: (pose: Pose) => void) => {
    for (const aspect of SCREENS) for (const p of [0, 1, 3.4, 7, 9]) check(stand(p, aspect, ROOM));
  };

  it("begins and ends with the page, high above the museum, looking down", () => {
    everywhere((pose) => {
      for (const far of [landing(0, pose), rising(risen(pose), pose)]) {
        expect(far.page).toBeCloseTo(1, 6);
        expect(far.sky).toBe(true);
        expect(far.pose.y).toBeGreaterThan(50);
        expect(far.pose.pitch).toBeLessThan(-1.4);
      }
    });
  });

  it("stands exactly where the walk goes on", () => {
    everywhere((pose) => {
      for (const now of [landing(landed(pose), pose), rising(0, pose)]) {
        for (const k of Object.keys(pose) as (keyof Pose)[])
          expect(now.pose[k]).toBeCloseTo(pose[k], 5);
        expect(now.page).toBe(0);
        expect(now.sky).toBe(false);
      }
    });
  });

  it("is quick, breaks the roof at the roof, and never goes through the floor or jumps", () => {
    everywhere((pose) => {
      expect(landed(pose)).toBeLessThan(2.2);
      expect(risen(pose)).toBeLessThan(1.5);
      for (const move of [landing, rising]) {
        let last = move(0, pose);
        for (let t = 0.004; t <= 2.3; t += 0.004) {
          const now = move(t, pose);
          expect(now.pose.y).toBeGreaterThan(1.05);
          expect(Math.abs(now.pose.y - last.pose.y)).toBeLessThan(
            now.sky || last.sky ? 0.65 : 0.06
          );
          expect(Math.abs(now.pose.pitch - last.pose.pitch)).toBeLessThan(0.025);
          if (now.sky !== last.sky) expect(Math.abs(now.pose.y - ROOF)).toBeLessThan(0.4);
          last = now;
        }
      }
    });
  });

  it("puts every piece back where it was", () => {
    expect(mending(0, 3)).toBe(3);
    expect(mending(MEND, 3)).toBe(0);
  });
});

/* A visitor whose device cannot draw the hall sees these instead. Made with: page.mjs stills (scripts/dev/museum). */
describe("the photographs of the exhibits", () => {
  it("are there for every study, by day and by night", () => {
    const names = WORKS.flatMap((key) => ["day", "dusk"].map((hour) => `still-${key}-${hour}`));
    expect(names.filter((name) => !existsSync(`public/gallery/${name}.webp`))).toEqual([]);
  });
});

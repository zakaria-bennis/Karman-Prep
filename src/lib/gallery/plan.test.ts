import { describe, expect, it } from "vitest";
import {
  BAY,
  GAP,
  HOME,
  LAND,
  RADIUS,
  RISE,
  STOPS,
  WEEK,
  WORKS,
  apart,
  landing,
  lap,
  nearest,
  rising,
  spoken,
  stand,
  walked,
  type Room,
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

describe("in and out through the roof", () => {
  /* hall.py: the beams hang down to 4.06 m and the opening beside the wall is 1.35 m wide, a beam every 1.25 m */
  const clear = (pose: { y: number; out: number; turn: number }, bay: number) => {
    if (pose.y < 3.9 || pose.y > 5) return;
    expect(pose.out).toBeGreaterThan(0.35);
    expect(pose.out).toBeLessThan(1.15);
    expect(Math.abs((pose.turn - bay * BAY) * RADIUS - GAP.along)).toBeLessThan(0.35);
  };

  it("passes between the beams, on every screen and from every work", () => {
    for (const aspect of SCREENS)
      for (let bay = 0; bay < STOPS; bay++) {
        const pose = stand(bay, aspect, ROOM);
        for (let t = 0; t <= LAND; t += 0.01) clear(landing(t, bay, pose), bay);
        for (let t = 0; t <= RISE; t += 0.01) clear(rising(t, bay, pose), bay);
      }
  });

  it("starts and ends out of sight above the roof, and stands exactly where the walk goes on", () => {
    const pose = stand(0, 1.6, ROOM);
    expect(landing(0, 0, pose).y).toBeGreaterThan(9);
    const down = landing(LAND, 0, pose);
    for (const k of ["turn", "out", "y", "yaw", "tall", "lift"] as const)
      expect(down[k]).toBeCloseTo(pose[k], 2);
    expect(rising(0, 0, pose)).toEqual(pose);
    expect(rising(RISE, 0, pose).y).toBeGreaterThan(9);
  });

  it("never goes through the floor and moves without a jump", () => {
    const pose = stand(0, 1.6, ROOM);
    for (const move of [landing, rising]) {
      let last = move(0, 0, pose);
      for (let t = 0.01; t <= 2; t += 0.01) {
        const now = move(t, 0, pose);
        expect(now.y).toBeGreaterThan(1.1);
        expect(Math.abs(now.y - last.y)).toBeLessThan(0.3);
        expect(Math.abs(now.yaw - last.yaw)).toBeLessThan(0.06);
        last = now;
      }
    }
  });
});

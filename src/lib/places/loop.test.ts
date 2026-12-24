// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WaterLoop } from "./loop";

/** Two players whose clocks and pictures the test moves by hand. */
interface Player {
  currentTime: number;
  paused: boolean;
  readyState: number;
  seeking: boolean;
  src?: string;
}
let players: Player[] = [];

beforeEach(() => {
  players = [];
  const real = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
    if (tag !== "video") return real(tag);
    const v = { currentTime: 0, paused: true, readyState: 0, seeking: false };
    players.push(v);
    return Object.assign(v, {
      play: () => ((v.paused = false), Promise.resolve()),
      pause: () => void (v.paused = true),
    }) as unknown as HTMLVideoElement;
  });
});
afterEach(() => vi.restoreAllMocks());

const arrives = (loop: WaterLoop, i: 0 | 1) => (loop.maps[i].needsUpdate = true);

it("keeps the still until the film's first picture has arrived, not only its clock", () => {
  const loop = new WaterLoop("water.mp4", 12);
  loop.tick(true);
  Object.assign(players[0], { readyState: 4, currentTime: 0.2 });
  loop.tick(true);
  expect(loop.shown).toBe(0);
  arrives(loop, 0);
  loop.tick(true);
  expect(loop.shown).toBe(1);
});

it("the second player takes over only with a new picture of its own", () => {
  const loop = new WaterLoop("water.mp4", 12);
  Object.assign(players[0], { readyState: 4, currentTime: 12.2 });
  players[1].readyState = 4;
  arrives(loop, 0);
  arrives(loop, 1); // an old picture, from its last turn
  loop.tick(true);
  expect(players[1].paused).toBe(false);
  expect(loop.mix).toBe(0);
  arrives(loop, 1);
  loop.tick(true);
  expect(loop.mix).toBeGreaterThan(0);
  players[0].currentTime = 12.9;
  loop.tick(true);
  expect(players[0].paused).toBe(true);
  expect(loop.mix).toBe(1);
});

it("asks for its film only when its light shows", () => {
  const loop = new WaterLoop("water.mp4", 12);
  loop.tick(false);
  expect(players.map((v) => v.src)).toEqual([undefined, undefined]);
  loop.tick(true);
  expect(players.map((v) => v.src)).toEqual(["water.mp4", "water.mp4"]);
});

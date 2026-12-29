// Where every seed of the dandelion is at any moment: those that still sit on the clock and tremble, and those that
// fly. Which of them fly depends only on how near exam day is, and their way only on the time.
import { NUMBERS } from "./parachute";

const SEATED = 148;
/** Seeds in the air at most: on their way from the clock, and on exam day from all over the meadow. */
const FROM_CLOCK = 40;
const FROM_AFAR = 58;
export const MOST = SEATED + FROM_CLOCK + FROM_AFAR;

const chance = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Evenly over a ball, each a little off its place; `go` says how near exam day must be before it lets go. */
const seated = (() => {
  const next = chance(31);
  return Array.from({ length: SEATED }, (_, i) => {
    const y = 1 - ((i + 0.5) / SEATED) * 2 + (next() - 0.5) * 0.03;
    const a = i * 2.399963 + (next() - 0.5) * 0.12;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    // the side away from the wind goes first
    const lee = 0.5 - 0.5 * (x * 0.72 + y * 0.62 + z * 0.2);
    return {
      x,
      y,
      z,
      go: 0.06 + 0.86 * Math.min(1, lee * 0.8 + next() * 0.36) ** 1.15 + (i % 14 === 3 ? 1 : 0),
      spin: next() * 6.28,
      size: 0.94 + 0.16 * next(),
      seed: next() * 100,
    };
  });
})();

const flying = (() => {
  const next = chance(808);
  return Array.from({ length: FROM_CLOCK + FROM_AFAR }, (_, i) => {
    const clock = i < FROM_CLOCK;
    const k = clock ? i / FROM_CLOCK : (i - FROM_CLOCK) / FROM_AFAR;
    // a few are near us and large; most are at the clock's own distance or further
    const deep = next();
    const size = clock
      ? mix(0.75, 1.35, deep)
      : i % 8 === 0
        ? mix(2.1, 3.2, deep)
        : mix(0.3, 1.7, deep ** 1.6);
    return {
      clock,
      from: clock ? 0.04 + 0.9 * k ** 0.8 : 0.72 + 0.24 * k,
      size,
      seconds: (clock ? 44 : 58) / mix(0.75, 1.25, Math.min(1, size * 0.5)) + next() * 9,
      at: next(),
      high: next(),
      a: next() * 6.28,
      rise: next(),
      spin: (next() - 0.5) * 0.9,
      seed: next() * 100,
    };
  });
})();

export interface Clock {
  /** Its middle on the card and its whole radius, in card heights. */
  x: number;
  y: number;
  radius: number;
}

export interface Placed {
  /** Seeds in focus: first those behind the clock's middle, then those before it, then those in the air. */
  behind: number;
  before: number;
  /** Those too near for the lens, for a picture of their own. */
  close: number;
}

/** Fills in the numbers of every seed (parachute.ts), sorted from far to near. */
export function place(
  sharp: Float32Array,
  close: Float32Array,
  clock: Clock,
  shape: number,
  t: number,
  near: number
): Placed {
  let n = 0;
  const write = (to: Float32Array, at: number, numbers: readonly number[]) =>
    to.set(numbers, at * NUMBERS);
  // the whole head nods, and gusts run over it
  const nod = 0.035 * Math.sin(t * 0.53) + 0.016 * Math.sin(t * 1.21 + 2);
  const [cn, sn] = [Math.cos(nod), Math.sin(nod)];
  const turn = 0.05 * Math.sin(t * 0.17);
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const list: (readonly [number, readonly number[]])[] = [];
  for (const s of seated) {
    const gone = ease(s.go, s.go + 0.035, near);
    if (gone >= 1) continue;
    const gust = Math.max(0, Math.sin(t * 0.6 - s.x * 1.8 + 0.8 * Math.sin(t * 0.21)));
    const shake = 0.012 + 0.03 * gust * gust;
    let x = s.x + shake * Math.sin(t * 5.1 + s.seed) + 0.03 * gust;
    let y = s.y + shake * Math.sin(t * 6.3 + s.seed * 1.7);
    let z = s.z + shake * Math.cos(t * 4.7 + s.seed * 2.3);
    [x, z] = [x * ct + z * st, z * ct - x * st];
    [x, y] = [x * cn + y * sn, y * cn - x * sn];
    const long = Math.hypot(x, y, z);
    [x, y, z] = [x / long, y / long, z / long];
    const hub = clock.radius * (0.78 + 0.03 * Math.sin(s.seed * 7)) * (1 + 0.5 * gone);
    const deep = (z + 1) / 2;
    list.push([
      z,
      [
        clock.x + x * hub,
        clock.y + y * hub,
        z * hub,
        clock.radius * 0.285 * s.size * (1 - gone),
        x,
        y,
        z,
        s.spin,
        mix(0.45, 1.08, deep),
        mix(0.34, 0.66, deep),
        mix(1.3, 0, Math.min(1, deep * 1.6)),
        hub - clock.radius * 0.24,
      ],
    ]);
  }
  list.sort((a, b) => a[0] - b[0]);
  let behind = 0;
  for (const [z, numbers] of list) {
    if (z < 0) behind++;
    write(sharp, n++, numbers);
  }
  const before = n - behind;
  let many = 0;
  const air: (readonly [number, readonly number[]])[] = [];
  for (const f of flying) {
    const on = ease(f.from, f.from + 0.05, near);
    if (on <= 0) continue;
    const p = (t / f.seconds + f.at) % 1;
    const lull = 0.035 * Math.sin(t * 0.31 + f.seed) + 0.02 * Math.sin(t * 0.73 + f.seed * 2);
    const unit = clock.radius * 0.285 * f.size;
    let x: number;
    let y: number;
    let grown = on;
    if (f.clock) {
      // it leaves the clock on the side the wind blows to, slowly at first
      const q = p ** 1.35;
      const reach = shape - clock.x + 0.7;
      const a = mix(-0.5, 1.25, f.high);
      x = clock.x + Math.cos(a) * clock.radius * 0.85 + q * reach + lull;
      y =
        clock.y + Math.sin(a) * clock.radius * 0.9 + q * mix(-0.15, 0.62, f.rise) * (1.2 - 0.5 * q);
      grown *= ease(0, 0.07, p);
    } else {
      const edge = 0.25 + unit * 1.6;
      x = -edge + p * (shape + 2 * edge) + lull;
      y = mix(0.06, 1.0, f.high) + (p - 0.5) * mix(-0.12, 0.4, f.rise);
    }
    y += 0.05 * Math.sin(t * 0.47 + f.seed * 3) + 0.03 * Math.sin(t * 0.89 + f.seed);
    // the seed hangs under its parachute and swings
    const swing =
      0.32 * Math.sin(t * 0.8 + f.seed) +
      0.16 * Math.sin(t * 1.37 + f.seed * 2) +
      0.42 * Math.sin(f.seed * 5) +
      0.2;
    const toward = 0.52 * Math.sin(t * 0.43 + f.seed * 1.3) + 0.55 * Math.cos(f.seed * 9);
    const [ax, ay, az] = [
      Math.sin(swing) * Math.cos(toward),
      Math.cos(swing) * Math.cos(toward),
      Math.sin(toward),
    ];
    const blur = f.size > 1.8;
    const small = ease(0.75, 0.3, f.size);
    const numbers = [
      x,
      y,
      0,
      unit * grown,
      ax,
      ay,
      az,
      f.a + t * f.spin,
      blur ? 1.15 : mix(1.1, 0.8, small),
      blur ? 0.8 : 0.95,
      blur ? 0 : mix(0, 1.1, small),
      unit * 1.45 * grown,
    ];
    if (blur) write(close, many++, numbers);
    else air.push([f.size, numbers]);
  }
  air.sort((a, b) => a[0] - b[0]);
  for (const [, numbers] of air) write(sharp, n++, numbers);
  return { behind, before: before + air.length, close: many };
}

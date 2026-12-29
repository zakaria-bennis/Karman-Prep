// Six hats with a brim, each its own shape: how a cowboy's curls up at the sides, a sombrero's turns up all round, and a
// bucket hat's falls. They are solids on the head (hatKit.ts), so they turn, tilt and are hidden with it.
import { brim, crown, placing, ring, seam, under, type Loop } from "./hatKit";
import type { MakeHat } from "./kinds";
import { RAD, facing, flat, n, type Tones, type V3 } from "./solid";

const { cos, sin, abs, PI } = Math;

const BLACK: Tones = ["#1d1924", "#3d3649", "#786c8c"],
  BLACK_UNDER: Tones = ["#15121b", "#2a2533", "#443c52"],
  RIBBON: Tones = ["#8c241b", "#c93c2f", "#ee7566"];
/** A tall silk hat, a little wider at the top, with a red ribbon and a brim that lifts at the sides. */
const topHat: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 0.86;
  const rolled = brim(
    put,
    [ring(0, 18.5), (a) => [cos(a) * B, -5 * cos(a) ** 4, sin(a) * B * 0.86]],
    BLACK,
    BLACK_UNDER,
    "#5d536d"
  );
  const body = crown(
    put,
    [
      ring(-0.5, 18.6),
      ring(2, 18.4),
      ring(9.5, 17.8),
      ring(24, 17.8),
      ring(35, 19.6),
      ring(36.2, 19),
    ],
    [BLACK, RIBBON, BLACK, BLACK, BLACK],
    { at: [0, -35.6, 0], tones: ["#2a2533", "#4b4259", "#857999"] }
  );
  // a long gleam down the silk
  const gleam = [-0.62, -0.42].map((x) => PI / 2 - x),
    silk = (h: number, a: number): V3 => put([cos(a) * 18.4, -h, sin(a) * 16.6]);
  const shine = [silk(11, gleam[0]), silk(33, gleam[0]), silk(33, gleam[1]), silk(11, gleam[1])];
  return {
    behind: rolled.back,
    front: rolled.lid(on.id) + body + flat(shine, "#cfc4e6", 'opacity=".22"') + rolled.front,
    shade: under(put, B),
  };
};

/** A round hard hat of felt with a rolled edge, a ribbon, and the ribbon's flat bow at the side. */
const bowler: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 0.84;
  const rolled = brim(
    put,
    [
      ring(0, 18.5),
      (a) => [cos(a) * B * 0.92, -1.6 * cos(a) ** 2, sin(a) * B * 0.8],
      (a) => [cos(a) * B, -2.4 - 4.4 * cos(a) ** 2, sin(a) * B * 0.86],
    ],
    BLACK,
    BLACK_UNDER,
    "#665b78",
    1.8
  );
  const dome = [8, 14, 19, 22.6, 24.6].map((h) =>
    ring(h, 18.8 * Math.sqrt(1 - ((h - 6) / 19.4) ** 2))
  );
  const band: Tones = ["#100d15", "#221d2a", "#40374c"];
  const bow = [
    [-3.4, 0.6],
    [0, 1.8],
    [3.4, 0.4],
    [3.4, 7.2],
    [0, 5.6],
    [-3.4, 7],
  ].map(([x, h]) => {
    const a = 0.5 - x / 18;
    return put([cos(a) * 19.4, -h, sin(a) * 17.4]);
  });
  return {
    behind: rolled.back,
    front:
      rolled.lid(on.id) +
      crown(
        put,
        [ring(-0.5, 18.6), ring(1, 18.7), ring(6.4, 18.8), ...dome],
        [BLACK, band, BLACK, BLACK, BLACK, BLACK, BLACK],
        {
          at: [0, -25.4, 0],
          tones: BLACK,
        }
      ) +
      (facing(bow) < 0 ? "" : flat(bow, "#0f0c14")) +
      rolled.front,
    shade: under(put, B),
  };
};

const HIDE: Tones = ["#774620", "#b3763d", "#e0ab6e"],
  HIDE_UNDER: Tones = ["#54300f", "#7f4f26", "#a06a39"],
  STRAP: Tones = ["#3b2210", "#5e3a1e", "#8b5d38"];
/** A cowboy's hat: pinched along the top, its brim curled up at both sides and dipping in front. */
const cowboy: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 1.2;
  const curled = brim(
    put,
    [
      ring(0, 18.5, 17),
      (a) => [cos(a) * B * 0.8, -2.6 * cos(a) ** 2 + 0.8 * abs(sin(a)), sin(a) * B * 0.66],
      (a) => [
        cos(a) * B * (1 - 0.06 * abs(cos(a))),
        -12 * cos(a) ** 2 + 2.2 * abs(sin(a)) ** 3,
        sin(a) * B * 0.86,
      ],
    ],
    HIDE,
    HIDE_UNDER,
    "#5e3a1e",
    1.6
  );
  const ridge: Loop = (a) => [
    cos(a) * 13.4,
    -(24.5 + 5.6 * abs(cos(a)) - 2.4 * sin(a)),
    sin(a) * 13,
  ];
  const body = crown(
    put,
    [ring(-0.5, 18.6, 17), ring(1, 18.6, 17), ring(6, 18.2, 16.6), ring(16, 17, 15.4), ridge],
    [HIDE, STRAP, HIDE, HIDE],
    { at: [0, -21, -1], tones: ["#5f3817", "#96602f", "#c48d53"] }
  );
  const plate = [-2.6, 2.6].flatMap((x, i) =>
    (i ? [5.4, 1.4] : [1.4, 5.4]).map((h) => put([x, -h, 17.6]))
  );
  return {
    behind: curled.back,
    front:
      curled.lid(on.id) +
      body +
      (facing(plate) < 0 ? "" : flat(plate, "#e9edf2", 'stroke="#8f99a5" stroke-width=".8"')) +
      curled.front,
    shade: under(put, B * 0.84, 6),
  };
};

const STRAW: Tones = ["#b3823a", "#e2b566", "#f8dfa0"],
  STRAW_2: Tones = ["#a2722e", "#d3a251", "#efd08a"],
  STRAW_UNDER: Tones = ["#865a22", "#b0813c", "#cda05a"];
/** A sombrero: a tall soft crown, a great brim turned up all round, and red pompons that swing from its edge. */
const sombrero: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 1.34,
    red = "#d0402f";
  const edge: Loop = (a) => [cos(a) * B, -5.5 - 2.5 * cos(a) ** 2, sin(a) * B * 0.84];
  const wide = brim(
    put,
    [ring(0, 18), (a) => [cos(a) * B * 0.84, 1.6 - 1.4 * cos(a) ** 2, sin(a) * B * 0.72], edge],
    STRAW,
    STRAW_UNDER,
    red,
    2.4,
    30
  );
  const zig: Loop = (a) => {
    const up = 5.6 + 2.4 * (abs((((a / PI) * 9) % 2) - 1) * 2 - 1);
    const r = 18.2 - up * 0.08;
    return [cos(a) * r, -up, sin(a) * r * 0.91];
  };
  const body = crown(
    put,
    [ring(-0.5, 18.2), ring(10, 17.4), ring(20, 14.6), ring(28, 10.4), ring(32, 6)],
    [STRAW, STRAW, STRAW, STRAW],
    { at: [0, -33.4, 0], tones: STRAW }
  );
  // the pompons hang by a thread, one after another, and are late when the head moves
  const middle = put([0, 0, 0])[2];
  let balls = "";
  for (let i = 0; i < 9; i++) {
    const a = PI * (0.08 + (i / 8) * 0.84),
      p = put(edge(a));
    if (p[2] < middle) continue;
    const sway = (on.lag.hat * 0.5 + sin(i * 2.1) * 2) * RAD,
      x = p[0] + sin(sway) * 6,
      y = p[1] + cos(sway) * 6;
    balls += `<path d="M${n(p[0])} ${n(p[1])}L${n(x)} ${n(y)}" stroke="${red}" stroke-width=".9"/><circle cx="${n(x)}" cy="${n(y + 1)}" r="2.7" fill="#b93426"/><circle cx="${n(x - 0.6)}" cy="${n(y + 0.3)}" r="1.7" fill="#ea6a58"/>`;
  }
  return {
    behind: wide.back,
    front:
      wide.lid(on.id) +
      body +
      seam(put, zig, red, 2) +
      seam(put, ring(11.4, 17.5, 15.9), "#2f8f86", 1.6) +
      wide.front +
      balls,
    shade: under(put, B * 0.78, 7),
  };
};

const YELLOW: Tones = ["#c28a1e", "#f0bd45", "#ffe08a"],
  LINING: Tones = ["#9a6a14", "#c79128", "#dcae4b"];
/** A cotton bucket hat: a flat top, and a soft brim that falls all round, sewn round and round. */
const bucket: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 0.88;
  const at = (k: number): Loop => {
    const r = 18.6 + (B - 18.6) * k;
    return (a) => [cos(a) * r, -3.6 + 8 * k + sin(a * 4 + 0.7) * 0.7 * k, sin(a) * r * 0.9];
  };
  const soft = brim(put, [at(0), at(0.5), at(1)], YELLOW, LINING, "#d59f2c", 1.4);
  const stitch = 'stroke-dasharray="1.6 1.5"';
  return {
    behind: soft.back,
    front:
      soft.lid(on.id) +
      crown(
        put,
        [ring(2, 18.7), ring(5, 18.4), ring(20, 16.2), ring(22, 14.6)],
        [YELLOW, YELLOW, YELLOW],
        {
          at: [0, -22.6, 0],
          tones: YELLOW,
        }
      ) +
      seam(put, ring(19.4, 16.4), "#b57f18", 0.8, stitch) +
      soft.front +
      seam(put, at(0.4), "#b57f18", 0.8, stitch) +
      seam(put, at(0.72), "#b57f18", 0.8, stitch),
    shade: under(put, B * 0.96, 7),
  };
};

/** A straw hat for the garden: a low crown, a red ribbon with its ends hanging behind, and a wide woven brim. */
const straw: MakeHat = (on) => {
  const put = placing(on),
    B = on.fit.hat.brim * 1.12;
  const at = (k: number): Loop => {
    const r = 18.4 + (B - 18.4) * k;
    return (a) => [cos(a) * r, (0.8 + sin(a * 3 + 1.1) * 1.3) * k, sin(a) * r * 0.87];
  };
  const woven = brim(
    put,
    [at(0), at(0.36), at(0.7), at(1)],
    (i) => (i % 2 ? STRAW_2 : STRAW),
    STRAW_UNDER,
    "#c08f42",
    1.5,
    30
  );
  const plait = (i: number) => (i % 2 ? STRAW_2 : STRAW);
  const long = (x: number, lean: number) => {
    const sway = (on.lag.hat * 0.5 + lean) * RAD,
      row = (k: number, w: number): V3 =>
        put([x + w + sin(sway) * 20 * k, -2 + cos(sway) * 20 * k, -17 - 6 * k]);
    return flat([row(0, -2.4), row(0, 2.4), row(1, 3), row(0.86, 0), row(1, -3)], "#b5332a");
  };
  return {
    behind: long(-4, 9) + long(4, -7) + woven.back,
    front:
      woven.lid(on.id) +
      crown(
        put,
        [ring(-0.5, 18.6), ring(1, 18.6), ring(7, 18), ring(12, 17), ring(15.4, 13.6), ring(17, 8)],
        [STRAW, RIBBON, plait, plait, plait],
        {
          at: [0, -17.6, 0],
          tones: STRAW,
        }
      ) +
      woven.front,
    shade: under(put, B * 0.9, 6),
  };
};

/** By its name in the wardrobe (accessoryHead.tsx). */
export const HATS: Partial<Record<string, MakeHat>> = {
  "Top hat": topHat,
  "Bowler hat": bowler,
  "Cowboy hat": cowboy,
  Sombrero: sombrero,
  "Bucket hat": bucket,
  "Straw hat": straw,
};

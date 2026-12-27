// Karman's feelings around the work: a welcome, a look round, getting ready, resting, something clicking, and the end of a day.
import { above, breathe, type Act } from "./act";
import { hop, ramp, span, wave } from "./pose";

export const WORKING = {
  // Hello: a hop, and an ear that waves.
  glad: {
    seconds: 5.4,
    held: 1.0,
    keys: [
      [0.25, 0.2, { sy: 0.9, sx: 1.06, y: 3, shut: 2, earL: 10, earR: 10 }, "out"],
      [
        0.46,
        0.36,
        {
          mouthWide: 8.5,
          smile: 5,
          mouthOpen: 9,
          blush: 0.9,
          cheeks: 1.2,
          brows: 1,
          browUp: 2.5,
          browSlant: 0.4,
          eyes: 1.06,
          earL: -3,
          earR: -3,
          earTall: 1.08,
          roll: -5,
          yaw: 7,
        },
      ],
      [
        2.35,
        0.26,
        {
          mouthWide: 7.4,
          smile: 6,
          mouthOpen: 5,
          blush: 1,
          cheeks: 1.25,
          shutR: 1,
          roll: 9,
          yaw: -8,
          earR: 6,
        },
      ],
      [3.15, 0.45, { mouthWide: 6.4, smile: 5.5, blush: 0.8, cheeks: 1.1, roll: 3 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.48, 0.44, 17) + hop(t, 0.95, 0.3, 6);
      const k = span(t, 0.7, 2.4);
      p.roll += wave(t - 0.75, 0.95) * 3.5 * k;
      breathe(p, t, 3.6);
    },
    ears: (t, p) => {
      const k = span(t, 0.7, 2.4),
        e = span(t, 0.6, 2.5);
      p.earR = p.earR * (1 - e) + (26 + wave(t - 0.7, 2.1) * 26) * e;
      p.earL -= 6 * e;
      p.earTall += 0.08 * e;
      p.roll -= 4 * k;
    },
    blinks: [1.5, 4.3],
  },
  // Looks one way, then the other, then leans in with an ear up.
  curious: {
    seconds: 6,
    held: 3.0,
    keys: [
      [
        0.2,
        0.42,
        {
          yaw: -23,
          roll: -6,
          earL: -4,
          earR: 13,
          brows: 1,
          browL: 3.4,
          browUp: 0.4,
          lookX: -1.6,
          mouthWide: 3,
          smile: 1.8,
          eyes: 1.05,
        },
      ],
      [
        1.35,
        0.42,
        {
          yaw: 23,
          roll: 8,
          earL: 14,
          earR: -5,
          brows: 1,
          browR: 3.6,
          browUp: 0.4,
          lookX: 1.8,
          mouthWide: 3,
          smile: 1.8,
          eyes: 1.05,
        },
      ],
      [
        2.25,
        0.4,
        {
          yaw: 20,
          roll: 13,
          size: 1.09,
          y: 3,
          earR: -7,
          earL: 8,
          earTall: 1.08,
          eyes: 1.2,
          shine: 0.5,
          brows: 1,
          browUp: 3,
          browR: 2.4,
          mouthWide: 3,
          smile: 2,
          mouthOpen: 4.4,
          lookX: 1.4,
        },
      ],
      [
        4.1,
        0.5,
        {
          yaw: 12,
          roll: 7,
          earR: -3,
          earL: 4,
          brows: 1,
          browUp: 1.4,
          browR: 1.6,
          mouthWide: 5,
          smile: 4,
          eyes: 1.05,
        },
      ],
    ],
    moves: (t, p) => {
      breathe(p, t, 4.4);
    },
    ears: (t, p) => {
      const k = span(t, 2.6, 4.1);
      p.earL += (14 + wave(t - 2.6, 1.3) * 10) * k;
      p.earR -= 4 * k;
    },
    blinks: [1.4, 2.28, 3.4, 5.2],
  },
  // Eyes up, tapping an ear, first on one side and then the other.
  thinking: {
    seconds: 6.4,
    held: 1.4,
    keys: [
      [
        0.2,
        0.5,
        {
          yaw: 17,
          pitch: 10,
          roll: 7,
          lookX: 2,
          lookY: -2.6,
          brows: 1,
          browUp: 0.6,
          browR: 2.8,
          browSlant: -0.4,
          mouthWide: 3.4,
          smile: 0.2,
          mouthX: 3,
          mouthTilt: -0.8,
          earL: 4,
          earR: -3,
        },
      ],
      [
        2.6,
        0.55,
        {
          yaw: -16,
          pitch: 10,
          roll: -6,
          lookX: -2,
          lookY: -2.6,
          brows: 1,
          browUp: 0.6,
          browL: 2.8,
          browSlant: -0.4,
          mouthWide: 3.4,
          smile: 0.4,
          mouthX: -2.6,
          mouthTilt: 0.8,
          earR: 4,
          earL: -3,
        },
        "io",
      ],
      [
        4.5,
        0.55,
        {
          yaw: 9,
          pitch: 6,
          roll: 4,
          lookX: 1.2,
          lookY: -1.6,
          brows: 1,
          browUp: 0.8,
          browR: 1.4,
          mouthWide: 4,
          smile: 2.6,
          mouthX: 1.2,
        },
      ],
    ],
    moves: (t, p) => {
      const e = t > 1.75 && t < 2.15 ? wave(t - 1.75, 5) : 0;
      p.earR += e * 12;
      breathe(p, t, 5);
    },
    ears: (t, p) => {
      const a = span(t, 0.6, 2.5),
        b = span(t, 3, 4.4);
      p.earR += (34 + above(wave(t, 2.1)) * 14) * a;
      p.earL += (34 + above(wave(t, 2.1)) * 14) * b;
    },
    blinks: [0.3, 2.68, 3.9, 5.6],
  },
  // A breath, a firm nod, and he is ready.
  focused: {
    seconds: 5.4,
    held: 3.0,
    keys: [
      [
        0.25,
        0.7,
        {
          shut: 2,
          pitch: 5,
          size: 1.03,
          sy: 1.03,
          y: -3,
          mouthWide: 3.6,
          smile: 1.6,
          earL: 4,
          earR: 4,
        },
        "io",
      ],
      [
        1.25,
        0.3,
        {
          brows: 1,
          browUp: -0.6,
          browSlant: 2.2,
          lidUp: 0.1,
          lidTilt: 1.8,
          mouthWide: 5.4,
          smile: 2.6,
          mouthTilt: 0.6,
          earL: -6,
          earR: -6,
          earTall: 1.06,
          size: 1.04,
          lidLow: 0.06,
        },
      ],
      [
        2.75,
        0.24,
        {
          brows: 1,
          browUp: -0.4,
          browSlant: 2,
          lidUp: 0.08,
          lidTilt: 1.6,
          mouthWide: 6.2,
          smile: 4.6,
          mouthTilt: 0.7,
          earL: -6,
          earR: -6,
          earTall: 1.06,
          size: 1.06,
          roll: 5,
          yaw: -8,
        },
      ],
      [
        4,
        0.45,
        {
          brows: 1,
          browUp: 0,
          browSlant: 1.6,
          mouthWide: 6,
          smile: 4.6,
          earL: -4,
          earR: -4,
          earTall: 1.03,
        },
      ],
    ],
    moves: (t, p) => {
      p.pitch += hop(t, 1.65, 0.34, 13) + hop(t, 2.08, 0.3, 9);
      p.y -= hop(t, 1.65, 0.34, 4) + hop(t, 2.08, 0.3, 3);
      breathe(p, t, 4.4);
    },
    ears: (t, p) => {
      const k = span(t, 2.95, 3.9, 0.1),
        u = Math.abs(wave(t - 2.95, 1.35));
      p.earL -= 8 * u * k;
      p.earR -= 8 * u * k;
      p.earTall += 0.12 * u * k;
      p.y -= 3.5 * u * k;
    },
    blinks: [4.9],
  },
  // Two slow breaths, in and out.
  calm: {
    seconds: 8,
    held: 2.0,
    keys: [
      [0.3, 0.6, { shut: 2, mouthWide: 5, smile: 4, earL: 5, earR: 5, blush: 0.7 }, "io"],
      [6.7, 0.7, { mouthWide: 5.6, smile: 4.8, blush: 0.75, cheeks: 1.1, earL: 3, earR: 3 }, "io"],
    ],
    moves: (t, p) => {
      const c = (a: number) => ramp(a, a + 1.5, t) * (1 - ramp(a + 1.75, a + 3, t)),
        k = c(0.7) + c(3.8),
        out = span(t, 2.5, 3.6, 0.3) + span(t, 5.6, 6.6, 0.3);
      p.size += 0.06 * k;
      p.sy += 0.045 * k;
      p.y -= 7 * k;
      p.pitch += 9 * k;
      p.earL -= 9 * k;
      p.earR -= 9 * k;
      p.earL += 5 * out;
      p.earR += 5 * out;
      p.mouthOpen += 3.2 * out;
      p.mouthWide -= 2.2 * out;
      p.smile -= 3.4 * out;
      p.cheeks += 0.12 * out;
      p.y += 2.4 * out;
    },
    blinks: [7.5],
  },
  // A long stretch with a yawn, a shake, and he is awake.
  stretch: {
    seconds: 6,
    held: 1.7,
    keys: [
      [0.25, 0.3, { sy: 0.9, sx: 1.05, y: 4, shut: 2, earL: 12, earR: 12 }, "out"],
      [
        0.6,
        0.8,
        {
          sy: 1.1,
          sx: 0.95,
          y: -8,
          pitch: 14,
          shut: 3,
          mouthWide: 5,
          smile: 1,
          mouthOpen: 8.5,
          earL: 10,
          earR: 10,
          blush: 0.9,
        },
      ],
      [
        2.9,
        0.34,
        {
          sy: 0.94,
          sx: 1.04,
          y: 3,
          shut: 1,
          mouthWide: 6,
          smile: 4,
          mouthOpen: 2.6,
          earL: 13,
          earR: 13,
          blush: 0.9,
        },
      ],
      [
        4.15,
        0.45,
        {
          mouthWide: 6.6,
          smile: 5.6,
          blush: 0.9,
          cheeks: 1.2,
          roll: 5,
          eyes: 1.05,
          earL: 2,
          earR: 2,
        },
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 2.9, 0.35),
        q = wave(t - 1, 0.55);
      p.roll += q * 10 * k;
      const sh = span(t, 3.4, 4.1, 0.12);
      p.yaw += wave(t, 6) * 17 * sh;
      p.roll += wave(t + 0.03, 6) * 4 * sh;
      breathe(p, t, 4.7);
    },
    ears: (t, p) => {
      const k = span(t, 0.8, 2.9, 0.4),
        q = wave(t - 1, 0.55);
      p.earTall += 0.26 * k;
      p.earL += (-14 - q * 12) * k;
      p.earR += (-14 + q * 12) * k;
    },
    blinks: [4.2, 5.3],
  },
  // Something clicks: both ears shoot up.
  idea: {
    seconds: 5.4,
    held: 1.6,
    keys: [
      [
        0.15,
        0.4,
        {
          yaw: 14,
          pitch: 10,
          lookX: 1.6,
          lookY: -2.4,
          mouthWide: 3.2,
          smile: 0.4,
          mouthX: 2,
          brows: 1,
          browUp: 0.4,
        },
        "io",
      ],
      [1.1, 0.12, { sy: 0.92, y: 3, shut: 2 }, "out"],
      [
        1.22,
        0.24,
        {
          earL: -9,
          earR: -9,
          earTall: 1.22,
          eyes: 1.26,
          shine: 0.8,
          brows: 1,
          browUp: 5,
          mouthWide: 5.4,
          smile: 2,
          mouthOpen: 7.5,
          blush: 0.85,
          y: -4,
        },
      ],
      [
        2.2,
        0.35,
        {
          earL: -4,
          earR: -4,
          earTall: 1.1,
          eyes: 1.12,
          shine: 0.6,
          brows: 1,
          browUp: 3,
          mouthWide: 8,
          smile: 5.5,
          mouthOpen: 7,
          blush: 0.95,
          cheeks: 1.2,
          roll: -6,
          yaw: 10,
        },
      ],
      [
        3.9,
        0.45,
        {
          eyes: 1.05,
          mouthWide: 6.8,
          smile: 6,
          blush: 0.9,
          cheeks: 1.15,
          earL: -2,
          earR: -2,
          roll: -3,
        },
      ],
    ],
    moves: (t, p) => {
      p.y += hop(t, 1.22, 0.42, 15) + hop(t, 2.3, 0.3, 5) + hop(t, 2.64, 0.3, 5);
      breathe(p, t, 4.3);
    },
    ears: (t, p) => {
      const k = span(t, 1.22, 3.9, 0.14);
      p.earR -= 5 * k;
      p.earTall += 0.1 * k;
      p.earL += 26 * span(t, 2.2, 3.9);
      p.earR += above(wave(t - 2.3, 1.45)) * 10 * span(t, 2.3, 3.6);
    },
    blinks: [2.1, 3.3, 4.8],
  },
  // A yawn, a nod, a start, and off again.
  sleepy: {
    seconds: 8,
    held: 1.9,
    keys: [
      [
        0.2,
        0.7,
        {
          lidUp: 0.42,
          lidTilt: -1.6,
          brows: 1,
          browUp: 2,
          browSlant: -1,
          earL: 15,
          earR: 15,
          earTall: 0.95,
          mouthWide: 3.4,
          smile: 1.8,
          y: 2,
          roll: -3,
        },
        "io",
      ],
      [
        1.3,
        0.5,
        {
          shut: 2,
          brows: 1,
          browUp: 4,
          browSlant: -1.4,
          mouthWide: 5.6,
          smile: -1,
          mouthOpen: 12,
          pitch: 13,
          y: -4,
          sy: 1.05,
          earL: 18,
          earR: 18,
        },
      ],
      [
        2.75,
        0.4,
        {
          lidUp: 0.46,
          lidTilt: -1.6,
          brows: 1,
          browUp: 1.6,
          browSlant: -1,
          earL: 15,
          earR: 15,
          earTall: 0.95,
          mouthWide: 3.4,
          smile: 2,
          y: 2,
          roll: -3,
        },
        "io",
      ],
      [
        3.4,
        1.5,
        {
          shut: 2,
          earL: 21,
          earR: 21,
          earTall: 0.93,
          mouthWide: 3.4,
          smile: 2,
          pitch: -17,
          y: 9,
          roll: -9,
        },
        "io",
      ],
      [
        4.95,
        0.13,
        {
          openL: 1.12,
          openR: 1.12,
          brows: 1,
          browUp: 4,
          earL: -5,
          earR: -5,
          earTall: 1.08,
          y: -3,
          mouthWide: 3,
          smile: 0.4,
        },
      ],
      [
        5.65,
        0.9,
        {
          shut: 2,
          earL: 19,
          earR: 19,
          earTall: 0.94,
          mouthWide: 4.4,
          smile: 3.6,
          pitch: -9,
          y: 5,
          roll: -8,
          blush: 0.75,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      breathe(p, t, 6.4, 2.4);
      if (t > 3.4 && t < 3.75) {
        p.shut = 0;
        p.lidUp = 0.5 + (t - 3.4);
      }
    },
    ears: (t, p) => {
      p.earL += 16 * span(t, 1.4, 2.8, 0.3);
      p.earR += 16 * span(t, 1.4, 2.8, 0.3);
    },
    blinks: [5.35],
  },
} satisfies Record<string, Act>;

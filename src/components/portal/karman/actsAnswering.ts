// Karman's feelings about what happened: a result, a prize, a streak at risk, a warning, a lost page.
import { above, breathe, type Act } from "./act";
import { hop, ramp, span, wave } from "./pose";

export const ANSWERING = {
  // A leap, a spin, and four happy bounces.
  joy: {
    seconds: 5.6,
    held: 0.98,
    keys: [
      [
        0.2,
        0.22,
        { sy: 0.84, sx: 1.1, y: 6, shut: 3, earL: 15, earR: 15, mouthWide: 5, smile: 4 },
        "out",
      ],
      [
        0.42,
        0.26,
        {
          shut: 1,
          mouthWide: 10,
          smile: 4,
          mouthOpen: 13,
          blush: 1,
          cheeks: 1.4,
          earL: 2,
          earR: 2,
          earTall: 1.08,
        },
      ],
      [
        3.6,
        0.45,
        { mouthWide: 9, smile: 6, mouthOpen: 7.5, blush: 1, cheeks: 1.3, eyes: 1.1, shine: 0.6 },
      ],
    ],
    moves: (t, p) => {
      const u = ramp(0.46, 1.06, t);
      p.roll += u < 1 ? 360 * u : 0;
      p.y += hop(t, 0.42, 0.72, 34);
      for (let i = 0; i < 4; i++) {
        const a = 1.28 + i * 0.54;
        p.y += hop(t, a, 0.44, 13);
        const land = span(t, a + 0.4, a + 0.58, 0.07);
        p.sy -= 0.09 * land;
        p.sx += 0.06 * land;
      }
      const k = span(t, 1.25, 3.5);
      p.roll += wave(t - 1.28, 0.93) * 9 * k;
      p.mouthOpen += wave(t, 3.7) * 1.4 * k;
      breathe(p, t, 4);
    },
    ears: (t, p) => {
      const k = span(t, 1.25, 3.5);
      const u = above(wave(t - 1.28, 1.85));
      p.earL += (8 + 30 * u) * k;
      p.earR += (8 + 30 * u) * k;
    },
    blinks: [4.5],
  },
  // Chin up, eyes shut, and one wink.
  proud: {
    seconds: 6.2,
    held: 1.6,
    keys: [
      [
        0.25,
        0.5,
        {
          pitch: 13,
          yaw: 9,
          shut: 1,
          mouthWide: 7.4,
          smile: 6.6,
          blush: 1,
          cheeks: 1.35,
          earL: 3,
          earR: 3,
          earTall: 1.06,
          y: -5,
          sy: 1.04,
        },
      ],
      [
        2.5,
        0.2,
        {
          pitch: 11,
          yaw: 9,
          shutL: 0,
          shutR: 1,
          openL: 1.08,
          brows: 1,
          browL: 3,
          browUp: 0.5,
          lookX: -1.2,
          shine: 0.3,
          mouthWide: 7.4,
          smile: 6.6,
          blush: 1,
          cheeks: 1.35,
          earL: -4,
          earR: 3,
          earTall: 1.06,
          y: -5,
          sy: 1.04,
        },
      ],
      [
        3.4,
        0.24,
        {
          pitch: 14,
          yaw: -7,
          shut: 1,
          mouthWide: 8,
          smile: 7.4,
          blush: 1,
          cheeks: 1.45,
          earL: 3,
          earR: 3,
          earTall: 1.06,
          y: -5,
          sy: 1.04,
        },
      ],
      [4.9, 0.5, { mouthWide: 7.4, smile: 6.4, blush: 0.95, cheeks: 1.25, pitch: 4 }],
    ],
    moves: (t, p) => {
      p.roll += wave(t - 3.5, 0.8) * 5 * span(t, 3.5, 4.9);
      p.roll += wave(t - 0.6, 0.5) * 3 * span(t, 0.6, 2.5);
      breathe(p, t, 5.3);
    },
    blinks: [5.7],
  },
  // Down for a moment, shakes it off, and sets himself for another go.
  again: {
    seconds: 5.6,
    held: 3.0,
    keys: [
      [
        0.15,
        0.4,
        {
          pitch: -9,
          earL: 13,
          earR: 13,
          brows: 1,
          browSlant: -1.4,
          browUp: 0.6,
          mouthWide: 3.6,
          smile: 0.4,
          lidUp: 0.14,
          y: 2,
        },
        "io",
      ],
      [0.95, 0.14, { shut: 3, mouthWide: 4.6, smile: 0.6, earL: 8, earR: 8 }],
      [
        1.85,
        0.26,
        {
          brows: 1,
          browSlant: 2.6,
          browUp: -0.2,
          lidTilt: 1.8,
          lidUp: 0.08,
          earL: -7,
          earR: -7,
          earTall: 1.1,
          mouthWide: 7.6,
          smile: 5.4,
          mouthTilt: 0.9,
          size: 1.06,
        },
      ],
      [
        4,
        0.45,
        {
          brows: 1,
          browSlant: 2,
          browUp: 0.2,
          earL: -4,
          earR: -4,
          earTall: 1.05,
          mouthWide: 7,
          smile: 5.4,
          mouthTilt: 0.7,
        },
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 0.98, 1.85, 0.1);
      p.yaw += wave(t, 6.4) * 24 * k;
      p.roll += wave(t + 0.03, 6.4) * 6 * k;
      const q = span(t, 2.1, 3.95, 0.12);
      p.y -= Math.abs(wave(t - 2.1, 2.16)) * 3.6 * q;
      breathe(p, t, 4.5);
    },
    ears: (t, p) => {
      const k = span(t, 2.1, 3.95, 0.12),
        a = Math.abs(wave(t - 2.1, 1.08)),
        b = Math.abs(Math.sin((t - 2.1) * Math.PI * 2 * 1.08 + Math.PI / 2));
      p.earL += 22 * a * k;
      p.earR += 22 * b * k;
    },
    blinks: [5.1],
  },
  // A head on one side, a slow blink, a kind nod: it is all right.
  okay: {
    seconds: 6.8,
    held: 2.8,
    keys: [
      [
        0.25,
        0.7,
        {
          roll: 10,
          earL: 17,
          earR: 15,
          earTall: 0.96,
          brows: 1,
          browSlant: -2,
          browUp: 1.4,
          mouthWide: 4.2,
          smile: 2.6,
          y: 2,
          blush: 0.75,
          eyes: 1.04,
        },
        "io",
      ],
      [
        1.5,
        0.45,
        {
          roll: 10,
          yaw: 9,
          earL: 17,
          earR: 13,
          earTall: 0.96,
          brows: 1,
          browSlant: -2,
          browUp: 1.6,
          mouthWide: 5.4,
          smile: 4.2,
          y: 2,
          blush: 0.85,
          cheeks: 1.1,
          eyes: 1.06,
          shine: 0.3,
        },
      ],
      [
        3.75,
        0.6,
        {
          roll: 6,
          earL: 8,
          earR: 7,
          brows: 1,
          browSlant: -1.4,
          browUp: 1.6,
          mouthWide: 6.4,
          smile: 5.4,
          blush: 0.9,
          cheeks: 1.2,
          eyes: 1.05,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      p.pitch += hop(t, 4.6, 0.5, 9);
      const b = span(t, 0.95, 1.5, 0.22);
      p.openL *= 1 - 0.9 * b;
      p.openR *= 1 - 0.9 * b;
      breathe(p, t, 5);
    },
    ears: (t, p) => {
      const k = span(t, 1.95, 3.6, 0.15),
        u = above(wave(t - 1.95, 1.25));
      p.earR += (10 + 16 * u) * k;
      p.pitch -= 5 * u * k;
      p.y += 2 * u * k;
    },
    blinks: [3.7, 5.9],
  },
  // Eyes wide, mouth open, looking it all over.
  amazed: {
    seconds: 5.8,
    held: 1.2,
    keys: [
      [0.3, 0.1, { sy: 0.94, y: 2, openL: 0.2, openR: 0.2 }, "out"],
      [
        0.42,
        0.22,
        {
          earL: -10,
          earR: -10,
          earTall: 1.28,
          eyes: 1.42,
          shine: 1,
          brows: 1,
          browUp: 7,
          browSlant: -0.4,
          mouthWide: 5.6,
          smile: -2,
          mouthOpen: 13.5,
          y: -9,
          sy: 1.08,
          sx: 0.96,
          pitch: 7,
          blush: 0.7,
        },
      ],
      [
        1.6,
        0.35,
        {
          earL: -8,
          earR: -8,
          earTall: 1.2,
          eyes: 1.4,
          shine: 1.2,
          brows: 1,
          browUp: 6,
          mouthWide: 6,
          smile: 0,
          mouthOpen: 10,
          y: -2,
          blush: 1,
          cheeks: 1.3,
        },
      ],
      [
        3.6,
        0.45,
        {
          earL: -4,
          earR: -4,
          earTall: 1.08,
          eyes: 1.22,
          shine: 0.9,
          brows: 1,
          browUp: 4,
          mouthWide: 8.4,
          smile: 5.4,
          mouthOpen: 8,
          blush: 1,
          cheeks: 1.3,
          size: 1.04,
        },
      ],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.42, 0.42, 14);
      p.x += wave(t, 13) * 1.3 * span(t, 0.6, 1.5, 0.15);
      const k = span(t, 1.9, 3.6);
      p.yaw += wave(t - 1.9, 0.62) * 13 * k;
      p.roll += wave(t - 1.9, 0.62) * 5 * k;
      breathe(p, t, 4);
    },
    ears: (t, p) => {
      const k = span(t, 1.7, 3.6);
      p.earL += wave(t, 7) * 3.5 * k;
      p.earR -= wave(t, 7) * 3.5 * k;
    },
    blinks: [1.55, 3.55, 4.9],
  },
  // Looks down at it, then up at you, ears low.
  hopeful: {
    seconds: 6.4,
    held: 3.0,
    keys: [
      [
        0.25,
        0.55,
        {
          pitch: -13,
          yaw: -13,
          roll: -4,
          earL: 18,
          earR: 18,
          brows: 1,
          browSlant: -2.4,
          browUp: 1,
          lookX: -1,
          lookY: 1.6,
          mouthWide: 3.6,
          smile: 0,
        },
        "io",
      ],
      [
        1.7,
        0.5,
        {
          pitch: 5,
          roll: 7,
          earL: 16,
          earR: 16,
          earTall: 0.98,
          eyes: 1.32,
          shine: 1.2,
          brows: 1,
          browSlant: -2.8,
          browUp: 4,
          mouthWide: 3.4,
          smile: 1.4,
          blush: 0.85,
        },
      ],
      [
        4.1,
        0.5,
        {
          pitch: 3,
          roll: 5,
          earL: 6,
          earR: 6,
          eyes: 1.24,
          shine: 1,
          brows: 1,
          browSlant: -1.8,
          browUp: 3.4,
          mouthWide: 5.4,
          smile: 4.4,
          blush: 0.95,
          cheeks: 1.15,
        },
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 2.3, 4, 0.2);
      p.roll += wave(t - 2.3, 0.6) * 3 * k;
      breathe(p, t, 4.6);
    },
    ears: (t, p) => {
      const k = span(t, 1.8, 6.2, 0.4);
      p.earL += (24 + wave(t, 1.6) * 4) * k;
      p.earR += (24 + wave(t, 1.6) * 4) * k;
      p.y += 2 * k;
    },
    blinks: [1.72, 3.4, 5.4],
  },
  // Brows down, and a slow shake of the head: no.
  stern: {
    seconds: 6,
    held: 1.2,
    keys: [
      [
        0.25,
        0.4,
        {
          brows: 1,
          browSlant: 3,
          browUp: -1.2,
          lidTilt: 2,
          lidUp: 0.24,
          earL: 9,
          earR: 9,
          mouthWide: 4.4,
          smile: -2.6,
          blush: 0.35,
          pitch: -3,
        },
      ],
      [
        0.95,
        0.35,
        {
          brows: 1,
          browSlant: 2.8,
          browUp: -1,
          lidTilt: 1.8,
          lidUp: 0.2,
          earL: 9,
          earR: 9,
          mouthWide: 4.4,
          smile: -2.4,
          blush: 0.35,
          roll: -3,
        },
      ],
      [
        3.5,
        0.5,
        {
          brows: 1,
          browSlant: 2,
          browUp: 0,
          browR: 2.4,
          lidUp: 0.22,
          earL: 5,
          earR: 2,
          mouthWide: 4.6,
          smile: -1.2,
          mouthTilt: 0.5,
          blush: 0.45,
          roll: 6,
          yaw: -6,
        },
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.25, 3.4, 0.2);
      p.yaw += wave(t - 1.25, 1.1) * 20 * k;
      p.roll += wave(t - 1.25, 1.1) * 4 * k;
      breathe(p, t, 4, 0.7);
    },
    blinks: [3.5, 5],
  },
  // Tips his head one way, then the other, and scratches an ear.
  confused: {
    seconds: 6.2,
    held: 1.0,
    keys: [
      [
        0.25,
        0.45,
        {
          roll: -15,
          earL: 16,
          earR: -3,
          brows: 1,
          browR: 4.4,
          browUp: 0,
          browSlant: 0.4,
          openL: 0.84,
          openR: 1.12,
          mouthWide: 4.4,
          smile: 0,
          crook: 1,
          yaw: -8,
        },
      ],
      [
        1.45,
        0.45,
        {
          roll: 15,
          earR: 16,
          earL: -3,
          brows: 1,
          browL: 4.4,
          browUp: 0,
          browSlant: 0.4,
          openR: 0.84,
          openL: 1.12,
          mouthWide: 4.4,
          smile: 0,
          crook: 1,
          yaw: 8,
        },
      ],
      [
        2.55,
        0.4,
        {
          roll: 8,
          yaw: -10,
          pitch: 5,
          lookX: 1,
          lookY: -2,
          brows: 1,
          browR: 3,
          browUp: 1,
          mouthWide: 3.8,
          smile: 0,
          crook: 1,
          earL: 3,
          earR: 9,
        },
      ],
      [
        4.7,
        0.45,
        {
          roll: 6,
          brows: 1,
          browR: 2.4,
          browUp: 1.6,
          browSlant: -0.8,
          mouthWide: 5.6,
          smile: 3.4,
          mouthTilt: 0.8,
          earL: 6,
          earR: 2,
          blush: 0.85,
          cheeks: 1.15,
        },
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 2.95, 4.5, 0.12);
      p.earR += wave(t, 4.4) * 4 * k;
      p.sweat = t > 3.4 && t < 5 ? (t - 3.4) / 1.6 : 0;
      breathe(p, t, 5.1);
    },
    ears: (t, p) => {
      const k = span(t, 2.95, 4.5, 0.12);
      p.earR += (18 + wave(t, 4.4) * 12) * k;
    },
    blinks: [1.48, 2.58, 4.72, 5.6],
  },
} satisfies Record<string, Act>;

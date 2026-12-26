// The owl's feelings, on the same sixteen moments as Karman's, each in an owl's own way. Its eyes are fixed, so it looks
// with its whole head; it says yes with a slow blink, and it shows how it is with its feathers.
import type { Act, Feeling } from "./kinds";
import type { OwlPose as Pose } from "./owl";
import { hop, ramp, span, wave } from "./play";
import { clamp } from "./solid";

const breathe = (p: Pose, t: number, from: number, deep = 1) => {
  const k = deep * ramp(from, from + 0.6, t) * Math.sin((t - from) * 1.9);
  p.puff += 0.1 * k;
  p.y -= 0.5 * k;
};
/** Settles every feather: a quick shake of the head with all of them standing out. */
const ruffle = (p: Pose, t: number, a: number, d = 0.7) => {
  const k = span(t, a, a + d, 0.16);
  p.roll += wave(t - a, 7.5) * 6.5 * k;
  p.puff += 0.9 * k;
};

export const OWL_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: two bobs of the head, as owls greet, and a hoot.
  glad: {
    seconds: 5,
    held: 1.1,
    blinks: [],
    slow: [3.4],
    keys: [
      [0.2, 0.2, { y: 4, sy: 0.93, sx: 1.04, tuftL: 14, tuftR: 14 }, "out"],
      [
        0.42,
        0.34,
        {
          y: -5,
          pitch: 7,
          smile: 1,
          blush: 1,
          tuftL: -8,
          tuftR: -8,
          tall: 1.1,
          puff: 0.35,
          beak: 0.75,
        },
      ],
      [1.5, 0.3, { y: 0, roll: 7, smile: 1, blush: 1, puff: 0.3, beak: 0.1 }],
      [2.6, 0.4, { roll: 4, blush: 0.8, puff: 0.2, low: 0.18 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.95, 0.26, 5) + hop(t, 1.24, 0.26, 3.6);
      p.beak *= 0.55 + 0.45 * Math.abs(wave(t, 2.2));
      breathe(p, t, 2.6);
    },
  },
  // It tips its head right over, one way and then the other, to see round a thing.
  curious: {
    seconds: 6,
    held: 1.6,
    blinks: [2.5],
    slow: [],
    keys: [
      [0.3, 0.55, { roll: -33, x: -5, y: 1, eyes: 1.08, tuftL: -10, tuftR: 10, tall: 1.1 }],
      [2.4, 0.6, { roll: 30, x: 5, y: 1, yaw: 9, eyes: 1.08, tuftL: 10, tuftR: -10, tall: 1.1 }],
      [
        4.2,
        0.45,
        { size: 1.09, pitch: -6, y: 2, eyes: 1.13, tuftL: -14, tuftR: -14, tall: 1.18, puff: -0.4 },
      ],
    ],
    moves: (t, p) => {
      p.y += wave(t - 1, 1.3) * 1.5 * span(t, 1, 2.4) + wave(t - 3, 1.3) * 1.5 * span(t, 3, 4.2);
    },
  },
  // It looks away over one shoulder, then the other, and its beak ticks as it counts.
  thinking: {
    seconds: 6.4,
    held: 1.7,
    blinks: [3.05],
    slow: [],
    keys: [
      [0.3, 0.7, { yaw: -34, pitch: 11, roll: -5, low: 0.2, tuftL: 4, tuftR: -10 }, "io"],
      [2.9, 0.8, { yaw: 33, pitch: 12, roll: 5, low: 0.2, tuftL: -10, tuftR: 4 }, "io"],
      [5.3, 0.5, { pitch: 2, eyes: 1.04 }],
    ],
    moves: (t, p) => {
      const k = span(t, 1.15, 2.75, 0.1) + span(t, 3.8, 5.2, 0.1);
      p.beak += k * clamp(wave(t, 2.6)) * 0.2;
      p.pitch += k * wave(t, 0.6) * 2;
    },
  },
  // It draws itself down low and level, as an owl does before it flies, and does not blink.
  focused: {
    seconds: 5.2,
    held: 2.4,
    blinks: [],
    slow: [0.7],
    keys: [
      [0.2, 0.5, { puff: 0.35, y: -2 }, "io"],
      [
        1.3,
        0.45,
        {
          size: 1.1,
          y: 6,
          pitch: -8,
          lidL: 0.24,
          lidR: 0.24,
          lean: 1,
          low: 0.16,
          tuftL: 8,
          tuftR: 8,
          tall: 1.1,
          puff: -0.6,
        },
      ],
      [
        3.6,
        0.22,
        {
          size: 1.1,
          y: 9,
          pitch: -15,
          lidL: 0.26,
          lidR: 0.26,
          lean: 1,
          low: 0.16,
          tuftL: 6,
          tuftR: 6,
          tall: 1.1,
          puff: -0.5,
        },
        "out",
      ],
      [3.86, 0.36, { size: 1.06, y: 1, pitch: 0, tuftL: -4, tuftR: -4, low: 0.1 }],
    ],
    moves: (t, p) => {
      p.x += wave(t - 1.8, 0.7) * 2.6 * span(t, 1.8, 3.5, 0.3);
    },
  },
  // Every feather loosens and settles, twice, with its eyes shut.
  calm: {
    seconds: 7.6,
    held: 2,
    blinks: [],
    slow: [6.2],
    keys: [
      [0.3, 1.7, { puff: 0.75, y: -3, lidL: 1, lidR: 1, tuftL: 16, tuftR: 16, pitch: 5 }, "io"],
      [2.2, 1.4, { puff: 0.1, y: 2, lidL: 1, lidR: 1, tuftL: 22, tuftR: 22, pitch: -2 }, "io"],
      [3.7, 1.4, { puff: 0.65, y: -2, lidL: 1, lidR: 1, tuftL: 16, tuftR: 16, pitch: 4 }, "io"],
      [5.2, 1, { puff: 0.15, y: 0, low: 0.12, tuftL: 6, tuftR: 6 }, "io"],
    ],
  },
  // It pulls itself up tall and thin, tufts to the sky, then shakes every feather back into place.
  stretch: {
    seconds: 5.6,
    held: 1.5,
    blinks: [],
    slow: [],
    keys: [
      [
        0.2,
        0.9,
        {
          sy: 1.13,
          sx: 0.92,
          y: -4,
          puff: -1,
          tall: 1.28,
          tuftL: -20,
          tuftR: -20,
          lidL: 0.55,
          lidR: 0.55,
          pitch: 13,
          beak: 0.95,
        },
        "io",
      ],
      [
        2.1,
        0.3,
        { sy: 0.94, sx: 1.04, y: 3, puff: 0.7, tuftL: 20, tuftR: 20, lidL: 1, lidR: 1 },
        "out",
      ],
      [3.2, 0.45, { puff: 0.35, eyes: 1.06, tall: 1.06, tuftL: -5, tuftR: -5, low: 0.1 }],
    ],
    moves: (t, p) => {
      ruffle(p, t, 2.3, 0.9);
    },
  },
  // The tufts shoot up and it hoots.
  idea: {
    seconds: 5,
    held: 1.3,
    blinks: [],
    slow: [3.6],
    keys: [
      [0.2, 0.35, { yaw: -16, roll: -7, lidL: 0.25, lidR: 0.25, tuftL: 14, tuftR: 14, y: 2 }, "io"],
      [
        0.9,
        0.26,
        {
          y: -8,
          sy: 1.07,
          sx: 0.96,
          eyes: 1.17,
          tall: 1.34,
          tuftL: -20,
          tuftR: -20,
          puff: -0.5,
          beak: 1,
        },
      ],
      [
        1.7,
        0.35,
        { y: -2, eyes: 1.08, tall: 1.12, tuftL: -9, tuftR: -9, beak: 0.25, blush: 0.7, low: 0.12 },
      ],
      [2.7, 0.35, { roll: 8, smile: 1, blush: 1, puff: 0.35, beak: 0.3 }],
      [3.5, 0.3, { roll: 5, blush: 0.7, puff: 0.2, low: 0.18 }],
    ],
  },
  // Fluffed up like a ball, bouncing and hooting.
  joy: {
    seconds: 5.2,
    held: 1.2,
    blinks: [],
    slow: [4.3],
    keys: [
      [0.15, 0.18, { y: 6, sy: 0.88, sx: 1.08, smile: 1, tuftL: 18, tuftR: 18 }, "out"],
      [
        0.34,
        0.3,
        { smile: 1, blush: 1, beak: 1, puff: 0.95, tall: 1.18, tuftL: -14, tuftR: -14, pitch: 7 },
      ],
      [3.3, 0.4, { smile: 1, blush: 1, beak: 0.4, puff: 0.6, tuftL: -4, tuftR: -4 }],
      [4, 0.4, { blush: 0.8, puff: 0.3, low: 0.2 }],
    ],
    moves: (t, p) => {
      [0.34, 0.92, 1.46, 1.98, 2.48].forEach((a, i) => {
        p.y += hop(t, a, 0.46, 17 - i * 2.6);
        p.sy -= 0.07 * span(t, a + 0.42, a + 0.58, 0.07);
        p.roll += (i % 2 ? 1 : -1) * 11 * span(t, a, a + 0.48, 0.18);
      });
      p.beak *= 0.6 + 0.4 * Math.abs(wave(t, 1.9));
    },
  },
  // Its chest goes out, its beak goes up, and one eye opens to see if you saw.
  proud: {
    seconds: 6,
    held: 1.8,
    blinks: [],
    slow: [],
    keys: [
      [
        0.25,
        0.6,
        {
          puff: 1.05,
          pitch: 15,
          y: -5,
          lidL: 1,
          lidR: 1,
          blush: 0.9,
          tuftL: 20,
          tuftR: 20,
          size: 1.03,
        },
      ],
      [
        2.7,
        0.3,
        {
          puff: 1.05,
          pitch: 13,
          y: -5,
          yaw: -8,
          lidL: 1,
          lidR: 0.12,
          blush: 0.9,
          tuftL: 20,
          tuftR: 0,
          size: 1.03,
        },
      ],
      [
        3.8,
        0.25,
        {
          puff: 1.05,
          pitch: 13,
          y: -5,
          yaw: -8,
          lidL: 1,
          lidR: 1,
          blush: 0.9,
          tuftL: 20,
          tuftR: 20,
          size: 1.03,
        },
        "out",
      ],
      [4.7, 0.6, { puff: 0.4, blush: 0.8, low: 0.2, pitch: 4 }],
    ],
    moves: (t, p) => breathe(p, t, 1, 0.8),
  },
  // It sinks for a moment, shakes its feathers, and squares up for another go.
  again: {
    seconds: 5.4,
    held: 3.2,
    blinks: [],
    slow: [],
    keys: [
      [
        0.2,
        0.7,
        {
          y: 6,
          pitch: -10,
          puff: -0.4,
          tuftL: 40,
          tuftR: 40,
          lidL: 0.16,
          lidR: 0.16,
          lean: 3.4,
          well: 0.5,
        },
        "io",
      ],
      [1.4, 0.3, { y: 1, tuftL: 10, tuftR: 10, puff: 0.5, lidL: 1, lidR: 1 }, "out"],
      [
        2.3,
        0.36,
        {
          size: 1.08,
          y: 1,
          eyes: 1.05,
          lidL: 0.16,
          lidR: 0.16,
          lean: 1.5,
          tuftL: -12,
          tuftR: -12,
          tall: 1.16,
          puff: 0.2,
          low: 0.1,
        },
      ],
      [4.1, 0.4, { size: 1.04, low: 0.18, blush: 0.6, tuftL: -4, tuftR: -4, puff: 0.2 }],
    ],
    moves: (t, p) => {
      ruffle(p, t, 1.5, 0.75);
      p.y -= hop(t, 3, 0.3, 5) + hop(t, 3.36, 0.3, 4);
      p.pitch += hop(t, 3, 0.3, 9) + hop(t, 3.36, 0.3, 7);
    },
  },
  // An owl's kindest look: its head on one side and a long slow blink.
  okay: {
    seconds: 6.4,
    held: 1.5,
    blinks: [],
    slow: [1.9, 4.5],
    keys: [
      [
        0.3,
        0.8,
        { roll: 15, x: 2, y: 1, low: 0.2, puff: 0.35, tuftL: 18, tuftR: 26, blush: 0.6, lean: -1 },
        "io",
      ],
      [3.4, 0.8, { roll: 6, y: 0, low: 0.24, puff: 0.35, tuftL: 12, tuftR: 14, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      breathe(p, t, 1, 0.8);
      p.pitch += hop(t, 3.6, 0.55, 7);
    },
  },
  // It goes thin and tall with surprise, and its head goes all round the thing.
  amazed: {
    seconds: 5.8,
    held: 1,
    blinks: [2.2],
    slow: [],
    keys: [
      [
        0.2,
        0.24,
        {
          sy: 1.09,
          sx: 0.94,
          y: -6,
          puff: -1,
          eyes: 1.24,
          beak: 1,
          tall: 1.3,
          tuftL: -18,
          tuftR: -18,
          pitch: 4,
        },
      ],
      [
        1.5,
        0.5,
        {
          yaw: -20,
          pitch: 9,
          eyes: 1.18,
          beak: 0.55,
          tall: 1.2,
          tuftL: -14,
          tuftR: -14,
          puff: -0.6,
        },
        "io",
      ],
      [
        2.5,
        0.8,
        {
          yaw: 22,
          pitch: 9,
          eyes: 1.18,
          beak: 0.55,
          tall: 1.2,
          tuftL: -14,
          tuftR: -14,
          puff: -0.6,
        },
        "io",
      ],
      [4, 0.4, { smile: 1, blush: 1, puff: 0.5, beak: 0.7, tuftL: -5, tuftR: -5 }],
      [5, 0.3, { blush: 0.8, puff: 0.3, low: 0.2 }],
    ],
  },
  // It makes itself small and round, tufts down, and looks up at you from under them.
  hopeful: {
    seconds: 6.2,
    held: 2.6,
    blinks: [2],
    slow: [],
    keys: [
      [0.3, 0.7, { y: 6, pitch: -17, tuftL: 34, tuftR: 34, puff: 0.4, lidL: 0.3, lidR: 0.3 }, "io"],
      [
        1.7,
        0.6,
        {
          y: 4,
          pitch: 9,
          tuftL: 46,
          tuftR: 46,
          puff: 0.55,
          eyes: 1.17,
          low: 0.08,
          blush: 0.6,
          roll: -8,
        },
      ],
      [
        3.8,
        0.6,
        {
          y: 3,
          pitch: 9,
          tuftL: 40,
          tuftR: 40,
          puff: 0.55,
          eyes: 1.17,
          low: 0.08,
          blush: 0.6,
          roll: 9,
        },
      ],
      [5.2, 0.5, { y: 0, pitch: 3, tuftL: 8, tuftR: 8, eyes: 1.08, blush: 0.6, puff: 0.25 }],
    ],
    moves: (t, p) => {
      p.x += wave(t, 0.8) * 1.6 * span(t, 1.9, 5.2, 0.4);
    },
  },
  // Not okay, and it is sorry for it: tufts low, its eyes full, and a slow turn of the head each way, no.
  stern: {
    seconds: 6,
    held: 1.2,
    blinks: [],
    slow: [4.9],
    keys: [
      [
        0.25,
        0.65,
        {
          lidL: 0.14,
          lidR: 0.14,
          lean: 3.6,
          eyes: 1.06,
          well: 1,
          tuftL: 36,
          tuftR: 36,
          y: 3,
          puff: 0.1,
          pitch: -4,
        },
        "io",
      ],
      [
        4.3,
        0.6,
        { eyes: 1.05, well: 0.6, tuftL: 14, tuftR: 14, roll: 9, blush: 0.6, puff: 0.2 },
        "io",
      ],
    ],
    moves: (t, p) => {
      p.yaw += Math.sin((t - 1.2) * 3.3) * 17 * span(t, 1.2, 3.95, 0.35);
    },
  },
  // Its head goes over, and over, until it is nearly upside down, and one eye blinks and then the other.
  confused: {
    seconds: 6.4,
    held: 2.6,
    blinks: [],
    slow: [],
    keys: [
      [0.3, 0.5, { roll: -18, x: -2, tuftL: 8, tuftR: -8 }],
      [1.1, 0.5, { roll: -38, x: -6, tuftL: 16, tuftR: -12, eyes: 1.05 }],
      [1.9, 0.6, { roll: -72, x: -4, y: 0, tuftL: 22, tuftR: -14, eyes: 1.09 }],
      [4.2, 0.6, { roll: 12, x: 1, tuftL: -6, tuftR: 18, low: 0.12 }],
      [5.3, 0.4, { roll: 5, low: 0.14, blush: 0.6 }],
    ],
    moves: (t, p) => {
      p.lidL = Math.max(p.lidL, span(t, 2.75, 3.1, 0.12));
      p.lidR = Math.max(p.lidR, span(t, 3.25, 3.6, 0.12));
    },
  },
  // It sinks down into its own feathers. One eye opens, sees that all is well, and shuts.
  sleepy: {
    seconds: 8,
    held: 3,
    blinks: [],
    slow: [],
    keys: [
      [0.3, 0.9, { lidL: 0.55, lidR: 0.55, tuftL: 18, tuftR: 18, puff: 0.3, y: 1 }, "io"],
      [
        1.6,
        1.2,
        { lidL: 1, lidR: 1, tuftL: 34, tuftR: 34, puff: 0.85, y: 6, pitch: -9, roll: 5 },
        "io",
      ],
      [
        4.3,
        0.35,
        { lidL: 0.3, lidR: 1, tuftL: 6, tuftR: 34, puff: 0.7, y: 4, pitch: -4, roll: 2 },
        "io",
      ],
      [
        5.4,
        0.7,
        { lidL: 1, lidR: 1, tuftL: 36, tuftR: 36, puff: 0.95, y: 7, pitch: -10, roll: -5 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(2.4, 3, t) * (1 - span(t, 4.2, 5.6, 0.3));
      p.puff += 0.13 * k * Math.sin(t * 2.1);
      p.y += 0.9 * k * Math.sin(t * 2.1);
    },
  },
};

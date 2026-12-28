// The frog's feelings, on the same sixteen moments as Karman's, each in a frog's own way. Its eyes stand on domes, so it
// lifts and sinks them; it breathes and sings with its throat, it hops with its whole weight, and it thinks with its tongue.
import type { FrogPose as Pose } from "./frog";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import { clamp } from "./solid";

/** The small fast flutter of a frog's throat as it breathes. */
const flutter = (p: Pose, t: number, a: number, b: number, k = 1) => {
  p.throat += 0.13 * k * span(t, a, b, 0.4) * (0.5 + 0.5 * wave(t, 2.4));
};
/** A ribbit: the throat fills, the mouth lets it out. */
const ribbit = (p: Pose, t: number, a: number, d = 0.34, k = 1) => {
  const u = span(t, a, a + d, d * 0.4);
  p.throat += 0.9 * k * span(t, a - 0.1, a + d * 0.8, d * 0.4);
  p.mouth += 0.42 * k * u;
  p.sy += 0.05 * k * u;
};
/** A hop with its weight in it: down first, long in the air, flat as it lands. */
const leap = (p: Pose, t: number, a: number, d: number, h: number) => {
  const down = span(t, a - 0.16, a + 0.04, 0.08),
    land = span(t, a + d - 0.02, a + d + 0.18, 0.08),
    air = span(t, a, a + d, d * 0.3);
  p.y += hop(t, a, d, h);
  p.sy += -0.12 * down + 0.09 * air - 0.15 * land;
  p.sx += 0.08 * down - 0.05 * air + 0.1 * land;
  p.riseL += 3 * air - 3 * land;
  p.riseR += 3 * air - 3 * land;
};

export const FROG_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: up come the eyes, one and then the other, and a double ribbit.
  glad: {
    seconds: 5,
    held: 1.25,
    blinks: [4.1],
    keys: [
      [0.15, 0.22, { riseL: -9, riseR: -9, y: 3, sy: 0.94, grin: 0.5 }, "out"],
      [0.45, 0.24, { riseL: 3, riseR: -9, grin: 0.8 }],
      [0.68, 0.24, { riseL: 3, riseR: 3, grin: 1.1, pitch: 4 }],
      [1, 0.3, { smile: 1, blush: 1, grin: 1.2, pitch: 6 }],
      [2.5, 0.4, { roll: 5, blush: 0.8, grin: 0.95 }],
    ],
    moves: (t, p) => {
      ribbit(p, t, 1.12);
      ribbit(p, t, 1.56);
      flutter(p, t, 2.6, 4.9);
    },
  },
  // One eye goes up and looks by itself, then the other; then it leans right in.
  curious: {
    seconds: 6,
    held: 1.3,
    blinks: [3.05],
    keys: [
      [0.3, 0.4, { riseL: 7, riseR: -4, lookX: -0.9, lookY: 0.4, roll: 9, wide: 1.06 }],
      [1.9, 0.45, { riseL: -4, riseR: 7, lookX: 0.9, lookY: 0.4, roll: -9, wide: 1.06 }],
      [3.6, 0.45, { size: 1.13, y: 3, pitch: -7, riseL: 4, riseR: 4, wide: 1.16, grin: 0.2 }],
    ],
    moves: (t, p) => {
      flutter(p, t, 0.6, 5.6, 0.8);
      p.roll += 7 * span(t, 4.2, 5.4, 0.35) * wave(t - 4.2, 0.8);
    },
  },
  // Its eyes go up and round after the thought, and its tongue stands at the corner of its mouth.
  thinking: {
    seconds: 6.4,
    held: 2,
    blinks: [3.3],
    keys: [
      [
        0.3,
        0.5,
        { lookX: -0.8, lookY: 1, pitch: 6, yaw: -12, roll: -5, grin: -0.1, riseL: 2, riseR: 2 },
        "io",
      ],
      [
        3.2,
        0.6,
        { lookX: 0.8, lookY: 1, pitch: 6, yaw: 12, roll: 5, grin: -0.1, riseL: 2, riseR: 2 },
        "io",
      ],
      [5.3, 0.4, { grin: 0.5 }],
    ],
    moves: (t, p) => {
      p.grin -= 0.25 * span(t, 1, 5) * Math.max(0, wave(t, 0.7));
      p.throat +=
        0.35 * span(t, 1.2, 2.9, 0.5) * (0.5 + 0.5 * wave(t, 0.7)) +
        0.35 * span(t, 3.9, 5.2, 0.5) * (0.5 + 0.5 * wave(t, 0.7));
    },
  },
  // Only its eyes above the water: it goes low and flat and follows one small thing. Then the tongue.
  focused: {
    seconds: 5.4,
    held: 1.8,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        {
          y: 9,
          sy: 0.88,
          sx: 1.05,
          riseL: 3,
          riseR: 3,
          wide: 0.86,
          grin: -0.05,
          lidL: 0.24,
          lidR: 0.24,
          lookX: -0.8,
          pitch: -4,
        },
        "io",
      ],
      [
        1.3,
        1.6,
        {
          y: 9,
          sy: 0.88,
          sx: 1.05,
          riseL: 3,
          riseR: 3,
          wide: 0.8,
          grin: -0.05,
          lidL: 0.24,
          lidR: 0.24,
          lookX: 0.8,
          lookY: 0.4,
          pitch: -4,
        },
        "io",
      ],
      [3.3, 0.12, { y: 3, mouth: 0.5, aim: 0.85, lookX: 0.8, lookY: 0.6, grin: 0.4 }, "out"],
      [3.66, 0.3, { y: 0, grin: 1.1, riseL: -4, riseR: -4, lidL: 0.4, lidR: 0.4 }],
      [4.3, 0.4, { grin: 1, blush: 0.5 }],
    ],
    moves: (t, p) => {
      p.tongue = span(t, 3.32, 3.64, 0.11);
      if (p.tongue) p.aim = 0.85;
    },
  },
  // It sits as on a lily leaf: the throat fills slowly, holds, and goes down, with its eyes shut.
  calm: {
    seconds: 7.8,
    held: 2.3,
    blinks: [6.9],
    keys: [
      [0.3, 1, { lidL: 1, lidR: 1, grin: 0.75, riseL: -3, riseR: -3, y: 1 }, "io"],
      [6, 0.8, { grin: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 3.4, 1.1) + span(t, 3.7, 6, 1.1);
      p.throat += 0.85 * k;
      p.y -= 2.4 * k;
      p.pitch += 3 * k;
    },
  },
  // Flat as a pancake, then long as it can go, and a shake from side to side.
  stretch: {
    seconds: 5.4,
    held: 1.75,
    blinks: [],
    keys: [
      [
        0.3,
        0.45,
        { sy: 0.74, sx: 1.16, y: 6, lidL: 1, lidR: 1, riseL: -7, riseR: -7, grin: 0.1 },
        "io",
      ],
      [
        1.1,
        0.6,
        {
          sy: 1.2,
          sx: 0.88,
          y: -4,
          lidL: 1,
          lidR: 1,
          riseL: 7,
          riseR: 7,
          mouth: 0.85,
          pitch: 8,
          grin: 0.2,
        },
        "io",
      ],
      [2.3, 0.35, { sy: 1, sx: 1, grin: 0.6 }],
    ],
    moves: (t, p) => {
      const k = span(t, 2.6, 3.4, 0.2);
      p.roll += 9 * k * wave(t, 5);
      p.riseL += 4 * k * wave(t, 5);
      p.riseR -= 4 * k * wave(t, 5);
      flutter(p, t, 3.5, 5.3);
    },
  },
  // The eyes pop up out of its head, and the tongue goes straight up to catch it.
  idea: {
    seconds: 5,
    held: 1,
    blinks: [3.9],
    keys: [
      [0.2, 0.25, { riseL: -5, riseR: -5, lookY: 0.8, y: 3 }, "out"],
      [
        0.6,
        0.22,
        { riseL: 9, riseR: 9, wide: 1.18, lookY: 0.9, y: -7, pitch: 7, mouth: 0.45, grin: 0.9 },
      ],
      [1.6, 0.14, { riseL: 5, riseR: 5, lookY: 1, y: -3, pitch: 9, mouth: 0.6, grin: 0.8 }, "out"],
      [2, 0.3, { smile: 1, blush: 1, grin: 1.3, riseL: 1, riseR: 1 }],
      [3.3, 0.4, { grin: 1, blush: 0.7 }],
    ],
    moves: (t, p) => {
      p.tongue = span(t, 1.62, 1.96, 0.12);
      if (p.tongue) p.aim = 0.12;
      p.y += hop(t, 2.1, 0.36, 8);
    },
  },
  // It cannot sit still: three big hops, each with its mouth wide open.
  joy: {
    seconds: 5.2,
    held: 1.1,
    blinks: [4.4],
    keys: [
      [0.2, 0.25, { grin: 1.1, blush: 0.8 }],
      [0.6, 0.2, { smile: 1, grin: 1.4, blush: 1, mouth: 0.85 }],
      [3, 0.4, { grin: 1.2, blush: 0.9, mouth: 0.2 }],
      [3.8, 0.4, { grin: 1, blush: 0.7 }],
    ],
    moves: (t, p) => {
      leap(p, t, 0.8, 0.5, 30);
      leap(p, t, 1.55, 0.5, 34);
      leap(p, t, 2.3, 0.42, 20);
      p.roll += 12 * span(t, 0.8, 1.3, 0.2) - 12 * span(t, 1.55, 2.05, 0.2);
    },
  },
  // The throat goes out as far as it will go, chin up, and one eye slides over to see if you saw.
  proud: {
    seconds: 6,
    held: 1.7,
    blinks: [],
    keys: [
      [0.3, 0.7, { throat: 1.1, pitch: 9, y: -3, lidL: 0.52, lidR: 0.52, grin: 1, sx: 1.04 }],
      [
        2.4,
        0.3,
        {
          throat: 1.05,
          pitch: 9,
          y: -3,
          lidL: 0.52,
          lidR: 0,
          riseR: 5,
          lookX: 0.6,
          grin: 1,
          sx: 1.04,
        },
      ],
      [3.7, 0.3, { throat: 1.1, pitch: 9, y: -3, lidL: 0.52, lidR: 0.52, grin: 1.15, blush: 0.6 }],
      [5, 0.5, { grin: 0.9, blush: 0.5 }],
    ],
    moves: (t, p) => {
      p.throat += 0.05 * wave(t, 0.9) * span(t, 1, 5);
    },
  },
  // Down it sinks, a breath out through its lips, then the wide low crouch before a jump, and up.
  again: {
    seconds: 5.4,
    held: 2.7,
    blinks: [1.5],
    keys: [
      [
        0.2,
        0.5,
        { y: 6, riseL: -6, riseR: -6, grin: -0.5, lookY: -0.4, wide: 1.2, well: 0.5, sy: 0.94 },
        "io",
      ],
      [1.7, 0.35, { y: 0, grin: 0.2, riseL: 2, riseR: 2 }],
      [
        2.3,
        0.35,
        {
          y: 8,
          sy: 0.84,
          sx: 1.08,
          wide: 1.1,
          grin: 1.1,
          riseL: 2,
          riseR: 2,
          lookX: 0.5,
          lookY: 0.9,
          pitch: -5,
        },
      ],
      [3.3, 0.1, { grin: 0.9 }, "out"],
      [4, 0.4, { grin: 0.9, lidL: 0.12, lidR: 0.12 }],
    ],
    moves: (t, p) => {
      p.throat += 0.5 * span(t, 0.7, 1.3, 0.25);
      p.x += 1.8 * span(t, 2.6, 3.2, 0.1) * wave(t, 5);
      leap(p, t, 3.34, 0.44, 26);
    },
  },
  // It moves in close, sinks its eyes softly, and nods: slowly, twice.
  okay: {
    seconds: 6.4,
    held: 1.9,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        { roll: -10, x: -3, y: 2, grin: 0.75, riseL: -3, riseR: -3, wide: 1.1, lookX: 0.3 },
        "io",
      ],
      [
        1.5,
        0.5,
        {
          roll: -10,
          x: -3,
          y: 2,
          grin: 0.85,
          riseL: -5,
          riseR: -5,
          lidL: 0.6,
          lidR: 0.6,
          blush: 0.5,
        },
        "io",
      ],
      [
        2.6,
        0.6,
        { roll: 6, x: 2, y: 1, grin: 0.85, riseL: -2, riseR: -2, wide: 1.1, blush: 0.6 },
        "io",
      ],
      [5.4, 0.5, { grin: 0.8, blush: 0.4 }],
    ],
    moves: (t, p) => {
      const k = span(t, 3.2, 5, 0.25);
      p.pitch -= 6 * k * (0.5 - 0.5 * wave(t - 3.2 + 0.275, 0.9));
      p.y += 2.5 * k * (0.5 - 0.5 * wave(t - 3.2 + 0.275, 0.9));
      flutter(p, t, 0.6, 6.2, 0.7);
    },
  },
  // Its eyes shoot up on their domes, its jaw falls, and its tongue rolls out.
  amazed: {
    seconds: 5.8,
    held: 1.1,
    blinks: [2.9, 3.2],
    keys: [
      [0.15, 0.16, { riseL: -5, riseR: -5, sy: 0.92, y: 3 }, "out"],
      [
        0.36,
        0.26,
        { riseL: 12, riseR: 12, wide: 0.78, mouth: 1, grin: 0.1, y: -6, sy: 1.08, sx: 0.96 },
      ],
      [2.4, 0.4, { riseL: 8, riseR: 8, wide: 1.2, mouth: 0.75, grin: 0.5, size: 1.08, pitch: -4 }],
      [4, 0.4, { grin: 1.2, blush: 0.9, wide: 1.12, riseL: 3, riseR: 3, mouth: 0.3 }],
    ],
    moves: (t, p) => {
      p.y += 1.2 * span(t, 0.7, 2.2) * wave(t, 6);
      p.lookX += 0.8 * span(t, 2.7, 3.9, 0.3) * wave(t - 2.7, 0.85);
    },
  },
  // It makes itself small, sinks until its eyes are all there is, and looks up at you.
  hopeful: {
    seconds: 6.2,
    held: 2.2,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.7,
        { size: 0.93, y: 5, pitch: -9, lookY: 0.9, wide: 1.25, grin: 0.15, riseL: 1, riseR: 1 },
        "io",
      ],
      [
        1.9,
        0.5,
        {
          size: 0.95,
          y: 4,
          roll: 9,
          pitch: -9,
          lookY: 0.9,
          wide: 1.3,
          grin: 0.6,
          blush: 0.7,
          riseL: 2,
          riseR: 2,
        },
        "io",
      ],
      [
        4.2,
        0.5,
        {
          size: 0.97,
          y: 2,
          roll: -6,
          pitch: -6,
          lookY: 0.8,
          wide: 1.25,
          grin: 0.9,
          blush: 0.8,
          riseL: 3,
          riseR: 3,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      flutter(p, t, 0.8, 5.8, 1.2);
    },
  },
  // Not okay, and it is sorry for it: its eyes sink and grow wide, it swallows, and its head goes slowly, no.
  stern: {
    seconds: 6,
    held: 1.3,
    blinks: [5],
    keys: [
      [
        0.3,
        0.7,
        { grin: -0.7, riseL: -3, riseR: -3, wide: 1.32, well: 1, pitch: -4, y: 3, lookY: 0.4 },
        "io",
      ],
      [4.3, 0.6, { grin: 0.35, wide: 1.15, well: 0.6, roll: 5, blush: 0.5 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.45, 3.1, 0.35);
      p.yaw += 14 * k * wave(t - 1.45, 0.95);
      p.throat += 0.55 * span(t, 0.8, 1.3, 0.2) + 0.55 * span(t, 3.2, 3.8, 0.25);
      p.riseL -= 3 * span(t, 3.2, 3.7, 0.2);
      p.riseR -= 3 * span(t, 3.2, 3.7, 0.2);
    },
  },
  // Each eye goes its own way, and the head goes round after them.
  confused: {
    seconds: 6.2,
    held: 1.6,
    blinks: [],
    keys: [
      [0.3, 0.4, { roll: -16, riseL: 6, riseR: -6, grin: -0.3, wide: 0.82 }],
      [2.4, 0.5, { roll: 16, riseL: -6, riseR: 6, grin: -0.3, wide: 0.82 }],
      [4.6, 0.4, { grin: 0.6, blush: 0.5 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.8, 4.4, 0.4);
      p.apart += 0.9 * k * Math.cos(t * 3.4);
      p.lookY += 0.7 * k * Math.sin(t * 5);
      p.lidL = Math.max(p.lidL, span(t, 4.7, 4.95, 0.1));
      p.lidR = Math.max(p.lidR, span(t, 5.05, 5.3, 0.1));
    },
  },
  // The eyes go down into its head one after the other, and a small bubble of throat comes and goes with its snore.
  sleepy: {
    seconds: 8,
    held: 3.4,
    blinks: [],
    keys: [
      [0.3, 0.8, { lidL: 0.55, lidR: 0.45, riseL: -3, riseR: -2, grin: 0.3, y: 1 }, "io"],
      [1.4, 0.8, { lidL: 1, lidR: 0.6, riseL: -11, riseR: -4, grin: 0.3, y: 3, roll: -5 }, "io"],
      [
        2.4,
        0.8,
        { lidL: 1, lidR: 1, riseL: -11, riseR: -11, grin: 0.4, y: 6, roll: 4, pitch: -6 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(3, 3.6, t) * (1 - ramp(7.4, 8, t));
      p.throat += 0.6 * k * (0.5 + 0.5 * Math.sin((t - 3) * 2));
      p.mouth += 0.12 * k * clamp(Math.sin((t - 3) * 2 + 2));
      p.sy += 0.03 * k * Math.sin((t - 3) * 2);
    },
  },
};

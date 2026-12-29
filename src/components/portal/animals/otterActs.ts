// The otter's feelings, on the same sixteen moments as Karman's, each in an otter's own way: quick, wet and never quite still.
// It pops up, it feels with its whiskers, it floats, it drifts, it keeps a pebble in its cheek, and it plays with its breath.
import type { Act, Feeling } from "./kinds";
import type { OtterPose as Pose } from "./otter";
import { ramp, span, wave } from "./play";

const fan = (v: number, droop = 0) => ({ fanL: v, fanR: v, droop });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** On the water: up and down, and a little from side to side. */
const bob = (p: Pose, t: number, a: number, b: number, k = 1, hz = 0.42) => {
  const v = k * span(t, a, b, 0.6),
    u = (t - a) * Math.PI * 2 * hz;
  p.y -= 4 * v * Math.sin(u);
  p.roll += 5 * v * Math.sin(u * 0.5);
  p.x += 3 * v * Math.sin(u * 0.5 - 0.6);
};
/** A squeak: the mouth jumps open, the whiskers jump with it. */
const squeak = (p: Pose, t: number, a: number, k = 1) => {
  const v = k * span(t, a, a + 0.24, 0.08);
  p.mouth += 0.62 * v;
  p.y -= 3.4 * v;
  p.pitch += 4 * v;
  p.fanL += 0.4 * v;
  p.fanR += 0.4 * v;
};
/** It feels the air: the whiskers tremble. */
const feel = (p: Pose, t: number, a: number, b: number, k = 1) => {
  const v = k * span(t, a, b, 0.2);
  p.fanL += 0.2 * v * wave(t, 6);
  p.fanR += 0.2 * v * wave(t + 0.05, 6);
  p.nose += 0.22 * v * wave(t, 3);
};
const shake = (p: Pose, t: number, a: number, b: number, hz = 7) => {
  const v = span(t, a, b, 0.16);
  p.roll += 11 * v * wave(t - a, hz);
  p.yaw += 7 * v * wave(t - a + 0.04, hz);
  p.fanL += 0.5 * v * wave(t - a, hz);
  p.fanR -= 0.5 * v * wave(t - a, hz);
};

export const OTTER_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: it goes under, comes up where you did not expect it, and says so.
  glad: {
    seconds: 5.2,
    held: 2.3,
    blinks: [3.9],
    keys: [
      [0.2, 0.3, { y: 15, sy: 0.88, sx: 1.06, ...fan(-0.8), ...lids(0.5) }, "io"],
      [
        0.68,
        0.28,
        { y: -14, sy: 1.05, sx: 0.97, ...fan(0.8), wet: 0.8, eyes: 1.1, grin: 1.2 },
        "out",
      ],
      [1.75, 0.35, { y: -4, smile: 1, blush: 1, grin: 1.5, mouth: 0.4, ...fan(0.5) }],
      [3.5, 0.5, { roll: 5, grin: 1.2, blush: 0.85, fanL: 0.2, fanR: 0.2 }],
    ],
    moves: (t, p) => {
      shake(p, t, 1.02, 1.6);
      squeak(p, t, 2.5, 0.6);
      squeak(p, t, 2.85, 0.6);
    },
  },
  // It feels it all over with its whiskers, very near, before it looks at it at all.
  curious: {
    seconds: 5.8,
    held: 1.5,
    blinks: [3.3],
    keys: [
      [
        0.3,
        0.5,
        {
          yaw: -15,
          ...fan(1),
          reach: 0.9,
          y: 4,
          pitch: -5,
          wag: -0.5,
          lookX: -0.7,
          lookY: -0.4,
          grin: 0.4,
          size: 1.05,
        },
        "io",
      ],
      [
        2.2,
        0.5,
        {
          yaw: 15,
          ...fan(1),
          reach: 0.9,
          y: 2,
          pitch: 2,
          wag: 0.5,
          lookX: 0.7,
          lookY: 0.3,
          grin: 0.4,
          size: 1.05,
        },
        "io",
      ],
      [4, 0.45, { size: 1.13, y: 3, ...fan(0.8), eyes: 1.14, grin: 1.2 }, "io"],
    ],
    moves: (t, p) => {
      feel(p, t, 0.7, 5.2);
    },
  },
  // The pebble goes from cheek to cheek. It always does, when it is thinking.
  thinking: {
    seconds: 6.4,
    held: 1.55,
    blinks: [3.6],
    keys: [
      [
        0.3,
        0.5,
        {
          stone: 1,
          pebble: -1,
          lookX: -0.4,
          lookY: 0.9,
          pitch: 4,
          roll: -5,
          grin: 0.2,
          fanL: 0.3,
          blush: 0.4,
        },
        "io",
      ],
      [5.3, 0.45, { stone: 0, grin: 1.3, ...fan(0.4) }],
    ],
    moves: (t, p) => {
      const on = span(t, 0.7, 5.3, 0.3);
      const side = -1 + 2 * ramp(1.9, 2.25, t) - 2 * ramp(3.1, 3.45, t) + 2 * ramp(4.2, 4.55, t);
      p.pebble = side * on + 0;
      p.roll += 5 * on * (side + 1);
      p.lookX += 0.4 * on * (side + 1);
      p.fanL -= 0.3 * on * (side + 1) * 0.5;
      p.fanR += 0.3 * on * (side + 1) * 0.5;
      p.mouth += 0.1 * on * Math.max(0, wave(t, 1.7));
    },
  },
  // Low in the water, only what it needs above it. Nothing moves but its eyes.
  focused: {
    seconds: 5.4,
    held: 2,
    blinks: [4.7],
    keys: [
      [
        0.3,
        0.6,
        {
          y: 10,
          sy: 0.93,
          sx: 1.05,
          pitch: -7,
          ...fan(0.75),
          ...lids(0.28),
          lean: -0.8,
          low: 0.14,
          grin: 0.1,
          lookY: 0.3,
        },
        "io",
      ],
      [4.3, 0.4, { grin: 1.2, ...fan(0.2) }],
    ],
    moves: (t, p) => {
      p.lookX += 0.8 * span(t, 1.2, 3.9, 0.4) * wave(t - 1.2, 0.42);
      bob(p, t, 0.9, 4.2, 0.28);
    },
  },
  // It lies on the water and lets the water do it.
  calm: {
    seconds: 8,
    held: 2.6,
    blinks: [],
    slow: [6.9],
    keys: [
      [0.4, 1, { ...lids(1), pitch: 7, grin: 1.2, ...fan(-0.35, 0.3), blush: 0.7 }, "io"],
      [6.3, 0.9, { grin: 1.2 }, "io"],
    ],
    moves: (t, p) => {
      bob(p, t, 0.9, 6.7, 1.25, 0.3);
      p.puff += 0.3 * span(t, 1.2, 6.2, 0.6) * Math.max(0, wave(t - 1.2, 0.3));
    },
  },
  // A break: it blows a bubble, larger, larger. Oh.
  stretch: {
    seconds: 6,
    held: 2.55,
    blinks: [5.2],
    keys: [
      [0.25, 0.4, { puff: 1.1, pitch: 7, ...lids(1), ...fan(-0.6), y: -3, grin: 0.3 }, "io"],
      [
        0.95,
        1.7,
        {
          puff: 0.55,
          bubble: 1.15,
          pitch: 3,
          lookY: -1,
          ...fan(0.6),
          mouth: 0.12,
          grin: -0.3,
          eyes: 1.08,
          y: -1,
        },
        "io",
      ],
      [2.95, 0.1, { bubble: 0, ...lids(1), ...fan(1), wet: 0.5, y: 4, grin: 0, pitch: -3 }, "out"],
      [3.4, 0.35, { eyes: 1.16, grin: 0.2, ...fan(0.5), y: 1 }],
      [4.1, 0.35, { smile: 1, grin: 1.5, mouth: 0.4, blush: 1, ...fan(0.3) }],
    ],
    moves: (t, p) => {
      if (p.bubble > 0.1) p.bubble += 0.05 * wave(t, 1.6);
      for (const a of [4.45, 4.75]) p.y -= 4 * span(t, a, a + 0.26, 0.1);
    },
  },
  // Straight up out of the water, as tall as it can, and it has to tell everyone.
  idea: {
    seconds: 5.2,
    held: 1.35,
    blinks: [4.3],
    keys: [
      [0.15, 0.25, { y: 8, sy: 0.92, sx: 1.04, lookY: 0.5, grin: 0.4 }, "io"],
      [
        0.5,
        0.3,
        {
          y: -19,
          sy: 1.08,
          sx: 0.96,
          pitch: 5,
          eyes: 1.18,
          ...fan(1),
          grin: 1.3,
          lookY: 0.7,
          wet: 0.4,
        },
        "out",
      ],
      [2.7, 0.4, { y: -5, smile: 1, blush: 1, grin: 1.4, ...fan(0.4) }],
      [4, 0.4, { grin: 1.2, blush: 0.8 }],
    ],
    moves: (t, p) => {
      for (const a of [1.2, 1.55, 1.9, 2.25]) squeak(p, t, a);
      p.yaw += 15 * span(t, 1.5, 2.6, 0.2) * wave(t - 1.5, 0.95);
    },
  },
  // It turns over and over in the water, because it can.
  joy: {
    seconds: 5.6,
    held: 1.05,
    blinks: [4.9],
    keys: [
      [0.2, 0.3, { smile: 1, blush: 1, grin: 1.6, mouth: 0.75, ...fan(0.5), wet: 0.6 }],
      [4, 0.5, { grin: 1.3, blush: 0.95, wet: 0.2 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.4, 4, 0.5),
        u = (t - 0.4) * Math.PI * 2 * 0.72;
      p.x += 13 * k * Math.sin(u);
      p.y -= 10 * k * (1 - Math.cos(u)) - 6 * k;
      p.roll += 25 * k * Math.sin(u + 0.7);
      p.yaw += 12 * k * Math.sin(u + 1.4);
    },
  },
  // Its fur smooth, its whiskers laid back, its nose in the air. It winks.
  proud: {
    seconds: 5.8,
    held: 2.25,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        { y: -8, pitch: 11, ...fan(-0.9), ...lids(0.85), grin: 1.4, blush: 0.9, nose: 0.4 },
      ],
      [
        1.8,
        0.35,
        {
          y: -8,
          pitch: 6,
          yaw: -10,
          roll: 6,
          ...fan(-0.7),
          lidL: 0.1,
          lidR: 1,
          grin: 1.6,
          blush: 0.9,
        },
      ],
      [
        3,
        0.5,
        { y: -7, pitch: 7, yaw: 9, roll: -3, ...fan(-0.8), ...lids(0.42), grin: 1.4, blush: 0.9 },
        "io",
      ],
      [4.5, 0.5, { grin: 1.3 }],
    ],
  },
  // Soaked, its whiskers hanging. It shakes off every drop, and under it goes again.
  again: {
    seconds: 5.4,
    held: 0.85,
    blinks: [],
    keys: [
      [
        0.2,
        0.45,
        {
          y: 6,
          wet: 1,
          ...fan(-0.2, 1.1),
          pitch: -9,
          grin: -0.7,
          ...lids(0.15),
          lean: 3,
          eyes: 1.1,
          well: 0.5,
        },
        "io",
      ],
      [1.3, 0.3, { wet: 1.3, ...lids(1), grin: 0.2, y: 0 }, "io"],
      [
        2.3,
        0.3,
        { size: 1.09, pitch: -5, ...fan(0.7), ...lids(0.2), lean: -1.2, grin: 1.2, blush: 0.8 },
      ],
      [3.3, 0.24, { y: 16, sy: 0.88, sx: 1.06, ...fan(-1), ...lids(0.6), grin: 0.6 }, "io"],
      [3.9, 0.3, { y: -8, ...fan(0.6), wet: 0.5, grin: 1.5, eyes: 1.08 }, "out"],
      [4.6, 0.4, { grin: 1.2, blush: 0.7 }],
    ],
    moves: (t, p) => shake(p, t, 1.4, 2.25, 6.4),
  },
  // Otters hold on to each other so that nobody drifts off. It floats over, and stays by you.
  okay: {
    seconds: 6.6,
    held: 2.5,
    blinks: [1.3],
    keys: [
      [
        0.3,
        0.8,
        {
          x: 5,
          size: 1.06,
          roll: -8,
          eyes: 1.08,
          grin: 0.9,
          blush: 0.8,
          ...fan(0.1, 0.35),
          lookY: -0.2,
          lean: 0.6,
        },
        "io",
      ],
      [
        1.8,
        0.7,
        { x: 9, size: 1.1, roll: -17, y: 3, ...lids(1), grin: 1.2, blush: 1, ...fan(-0.2, 0.4) },
        "io",
      ],
      [4.9, 0.6, { x: 3, size: 1.03, roll: -5, grin: 1.2, blush: 0.9, eyes: 1.04 }, "io"],
    ],
    moves: (t, p) => bob(p, t, 1.6, 5.2, 0.7, 0.36),
  },
  // Its whiskers go off like a brush, a squeak too high to hear, and then it sinks, slowly.
  amazed: {
    seconds: 5.8,
    held: 0.95,
    blinks: [3.3],
    keys: [
      [
        0.15,
        0.14,
        { ...fan(1.15), eyes: 1.32, y: -13, sy: 1.05, wet: 1.1, mouth: 0.85, grin: -0.5 },
        "out",
      ],
      [
        1.7,
        1.1,
        {
          ...fan(0.9),
          eyes: 1.3,
          y: 12,
          sy: 0.93,
          sx: 1.04,
          wet: 0.5,
          mouth: 0.14,
          grin: 0,
          lookY: 0.7,
        },
        "io",
      ],
      [3.6, 0.3, { size: 1.1, y: -3, ...fan(1), eyes: 1.22, mouth: 0.45, grin: 1.4 }],
      [4.7, 0.4, { grin: 1.5, blush: 1 }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.3, 1.5, 0.1);
      p.x += 0.8 * v * wave(t, 13);
      p.fanL += 0.1 * v * wave(t, 13);
      p.fanR += 0.1 * v * wave(t, 13);
    },
  },
  // It treads water, looks up with all it has, and gives a very small squeak.
  hopeful: {
    seconds: 6,
    held: 1.35,
    blinks: [2.8],
    keys: [
      [
        0.3,
        0.6,
        {
          y: 5,
          size: 0.97,
          pitch: -8,
          lookY: 1,
          eyes: 1.24,
          ...fan(0, 0.8),
          grin: 0,
          lean: 1,
          blush: 0.9,
        },
        "io",
      ],
      [
        2.3,
        0.45,
        {
          y: 3,
          roll: 11,
          pitch: -6,
          lookY: 1,
          eyes: 1.28,
          ...fan(0.2, 0.5),
          grin: 0.5,
          lean: 0.8,
          blush: 1,
        },
        "io",
      ],
      [4.4, 0.45, { y: -2, lookY: 0.7, eyes: 1.2, ...fan(0.5), grin: 1.5, blush: 1 }, "io"],
    ],
    moves: (t, p) => {
      bob(p, t, 0.8, 4.4, 0.5, 0.9);
      squeak(p, t, 1.75, 0.32);
      squeak(p, t, 3.3, 0.32);
      squeak(p, t, 3.75, 0.32);
    },
  },
  // Not okay, and it is sorry for it: its whiskers hang, it shakes its head, and lets a small breath go.
  stern: {
    seconds: 6,
    held: 1.25,
    blinks: [5],
    slow: [2.9],
    keys: [
      [
        0.3,
        0.7,
        {
          pitch: -6,
          ...fan(-0.7, 1),
          ...lids(0.14),
          lean: 3.2,
          eyes: 1.16,
          well: 1,
          grin: -0.8,
          y: 4,
          lookY: 0.4,
        },
        "io",
      ],
      [4.3, 0.6, { ...fan(0, 0.2), eyes: 1.08, well: 0.6, grin: 0.5, roll: 6, blush: 0.75 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 2.95, 0.3);
      p.yaw += 14 * k * wave(t - 1.4, 1.15);
      p.fanL += 0.3 * k * wave(t - 1.5, 1.15);
      p.fanR -= 0.3 * k * wave(t - 1.5, 1.15);
      p.puff += 0.6 * span(t, 3.2, 3.7, 0.2) - 0.4 * span(t, 3.7, 4.2, 0.15);
    },
  },
  // One side's whiskers say one thing, the other side's another.
  confused: {
    seconds: 6,
    held: 1.2,
    blinks: [4.7],
    keys: [
      [
        0.3,
        0.4,
        {
          roll: 17,
          fanL: 1,
          fanR: -0.8,
          lookX: 0.4,
          lookY: 0.6,
          grin: -0.3,
          eyes: 1.1,
          lidR: 0.25,
          wag: 0.5,
        },
      ],
      [
        2,
        0.4,
        {
          roll: -17,
          fanL: -0.8,
          fanR: 1,
          lookX: -0.4,
          lookY: 0.6,
          grin: -0.3,
          eyes: 1.1,
          lidL: 0.25,
          wag: -0.5,
        },
      ],
      [3.6, 0.35, { y: 5, ...fan(0, 0.8), ...lids(0.3), grin: -0.6, puff: 0.5 }, "io"],
      [4.9, 0.4, { grin: 1.3, blush: 1 }],
    ],
    moves: (t, p) => feel(p, t, 0.6, 3.5, 0.8),
  },
  // It floats, its eyes close, it drifts away a little, wakes, comes back, and drifts again.
  sleepy: {
    seconds: 8.4,
    held: 6.5,
    blinks: [],
    keys: [
      [0.3, 0.5, { ...lids(1), pitch: 11, mouth: 1, grin: 0.2, y: -3, ...fan(0.5) }, "io"],
      [1.5, 0.5, { ...lids(0.62), y: 3, grin: 0.6, ...fan(-0.1, 0.4) }, "io"],
      [
        2.5,
        1.2,
        { ...lids(1), x: 6, y: 3, roll: 12, pitch: -5, grin: 0.8, ...fan(-0.5, 0.5) },
        "io",
      ],
      [4.05, 0.2, { ...lids(0.3), y: 0, x: 9, roll: 3, eyes: 1.04, ...fan(0.5), grin: 0.4 }, "out"],
      [4.6, 0.5, { ...lids(0.66), x: 0, y: 3, grin: 0.8, ...fan(0, 0.3) }, "io"],
      [
        5.4,
        1.1,
        { ...lids(1), y: 3, x: 3, roll: 11, pitch: -6, grin: 1, blush: 0.75, ...fan(-0.5, 0.5) },
        "io",
      ],
    ],
    moves: (t, p) => {
      bob(p, t, 5.6, 8.4, 0.5, 0.36);
      p.puff += 0.35 * span(t, 6.2, 8.4, 0.4) * Math.max(0, wave(t - 6.2, 0.46));
    },
  },
};

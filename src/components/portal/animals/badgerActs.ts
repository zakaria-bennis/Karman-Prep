// The badger's feelings, on the same sixteen moments as Karman's, each in a badger's own way: low to the ground, busy, and nose
// first. It can hardly see, so it comes right up to things. It digs with its snout, it wears the earth proudly, it scratches
// itself in the evening like nobody is there, it airs its bed, and its fur stands on end when it is surprised.
// This file holds the ones a result brings; badgerAtWork.ts the ones before it.
import type { BadgerPose as Pose } from "./badger";
import { ears, lids, sniff, dig, shake } from "./badgerMoves";
import { BADGER_AT_WORK } from "./badgerAtWork";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";

export const BADGER_ACTS: Record<Feeling, Act<Pose>> = {
  ...BADGER_AT_WORK,
  // It gallops round and round, all fur, and bumps down again.
  joy: {
    seconds: 5.6,
    held: 1.3,
    blinks: [4.9],
    keys: [
      [0.2, 0.25, { smile: 1, blush: 1, grin: 1.5, mouth: 0.65, fluff: 0.9, y: -4, ...ears(-10) }],
      [3.8, 0.5, { grin: 1.3, blush: 0.9, fluff: 0.2 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.4, 3.6, 0.3);
      p.x += 11 * k * wave(t - 0.4, 0.62);
      p.yaw += 20 * k * Math.cos((t - 0.4) * Math.PI * 2 * 0.62);
      for (let a = 0.45; a < 3.3; a += 0.4) {
        p.y += hop(t, a, 0.38, 10);
        p.pitch += 6 * span(t, a, a + 0.38, 0.16) - 3 * k;
      }
    },
  },
  // Straight up from the hole with earth on its nose, and it is not going to wipe it off.
  proud: {
    seconds: 6,
    held: 2,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        {
          y: -10,
          pitch: 11,
          nose: 0.8,
          ...lids(1),
          grin: 1.3,
          blush: 0.85,
          earth: 1,
          fluff: 0.8,
          ...ears(-4),
          size: 1.05,
        },
      ],
      [
        2.8,
        0.55,
        {
          y: -8,
          pitch: 6,
          nose: 0.6,
          yaw: 15,
          ...lids(0.42),
          grin: 1.3,
          blush: 0.85,
          earth: 1,
          fluff: 0.7,
          size: 1.05,
        },
        "io",
      ],
      [4.3, 0.5, { y: -4, smile: 1, grin: 1.4, blush: 1, earth: 0.9 }, "io"],
      [5.3, 0.45, { grin: 1.1, earth: 0.6 }],
    ],
    moves: (t, p) => {
      p.nose += 0.35 * span(t, 1.2, 1.6, 0.13) + 0.35 * span(t, 1.75, 2.15, 0.13);
    },
  },
  // The tunnel fell in. It backs out, shakes off the earth, and starts on the next one.
  again: {
    seconds: 5.8,
    held: 3.3,
    blinks: [],
    keys: [
      [
        0.25,
        0.45,
        {
          y: 9,
          size: 0.95,
          pitch: -8,
          ...ears(30),
          grin: -0.4,
          ...lids(0.2),
          lean: 2.6,
          earth: 1,
          eyes: 1.06,
          well: 0.4,
        },
        "io",
      ],
      [1.3, 0.25, { y: 1, ...lids(1), grin: 0.2, earth: 0.8 }, "io"],
      [
        2.45,
        0.35,
        {
          size: 1.1,
          y: 3,
          pitch: -4,
          ...ears(-14),
          ...lids(0.1),
          lean: 0.3,
          grin: 1.2,
          blush: 0.7,
          fluff: 0.4,
        },
      ],
      [4.8, 0.4, { grin: 1.2, blush: 0.7, earth: 0.4 }],
    ],
    moves: (t, p) => {
      shake(p, t, 1.4, 2.45, 5.6, 1.2);
      p.earth *= 1 - 0.9 * ramp(1.5, 2.3, t) * (1 - ramp(4.6, 5, t));
      dig(p, t, 3.55, 4.75, 2.6, 0.8);
    },
  },
  // It puts its nose against you, and leaves it there. Then it moves over: there is room in here.
  okay: {
    seconds: 6.6,
    held: 2.4,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          size: 1.1,
          y: 3,
          roll: -6,
          reach: 0.5,
          grin: 0.7,
          eyes: 1.08,
          blush: 0.75,
          lean: 0.8,
          ...ears(12),
        },
        "io",
      ],
      [
        1.5,
        0.6,
        {
          size: 1.17,
          y: 5,
          roll: -12,
          x: -2,
          reach: 0.8,
          nose: 0.4,
          ...lids(1),
          grin: 1,
          blush: 1,
          ...ears(20),
        },
        "io",
      ],
      [
        3.9,
        0.7,
        {
          size: 1.04,
          y: 2,
          x: 7,
          roll: 8,
          yaw: -12,
          grin: 1.1,
          eyes: 1.08,
          blush: 0.9,
          ...ears(2),
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 2.1, 3.9, 0.3);
      p.nose += 0.3 * k * wave(t - 2.1, 1.1);
      p.y += 1.6 * k * wave(t - 2.1, 1.1);
    },
  },
  // Every hair stands up, and it is twice the badger it was.
  amazed: {
    seconds: 5.8,
    held: 0.9,
    blinks: [2.4, 2.65],
    keys: [
      [
        0.15,
        0.2,
        {
          ...ears(-30),
          eyes: 1.34,
          y: -9,
          fluff: 1.35,
          grin: 0.1,
          mouth: 0.75,
          nose: 0.4,
          size: 1.04,
        },
        "out",
      ],
      [
        1.9,
        0.5,
        {
          ...ears(-22),
          eyes: 1.28,
          y: 0,
          fluff: 0.8,
          grin: 0.4,
          mouth: 0.35,
          reach: 0.9,
          size: 1.1,
        },
        "io",
      ],
      [3.9, 0.45, { grin: 1.4, blush: 1, mouth: 0.25, eyes: 1.12, fluff: 0.3 }],
    ],
    moves: (t, p) => {
      p.fluff += 0.15 * span(t, 0.4, 1.8, 0.15) * wave(t, 8);
      sniff(p, t, 2.5, 3.8, 4, 1.4);
    },
  },
  // It has come up only as far as its eyes, and asks whether it may come the rest of the way.
  hopeful: {
    seconds: 6.4,
    held: 2.1,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 10,
          size: 0.95,
          pitch: -9,
          lookY: 1,
          eyes: 1.24,
          nose: 0.4,
          grin: 0.2,
          ...ears(20),
          blush: 0.8,
          lean: 1.4,
        },
        "io",
      ],
      [
        2.6,
        0.5,
        {
          y: 6,
          pitch: -6,
          lookY: 1,
          eyes: 1.26,
          nose: 0.6,
          grin: 0.4,
          roll: -8,
          ...ears(6),
          blush: 0.9,
          lean: 1,
        },
        "io",
      ],
      [4.5, 0.5, { y: -1, lookY: 0.6, eyes: 1.18, grin: 1.4, blush: 1, ...ears(-14) }, "io"],
    ],
    moves: (t, p) => {
      sniff(p, t, 1.1, 2.4, 2.8, 1);
      sniff(p, t, 3.2, 4.3, 3.4, 1);
    },
  },
  // Not okay, and it is sorry for it: its nose sinks, it rubs it slowly on the ground, and it looks up at you.
  stern: {
    seconds: 6.2,
    held: 1.35,
    blinks: [5.2],
    slow: [3],
    keys: [
      [
        0.3,
        0.8,
        {
          pitch: -7,
          y: 6,
          nose: -0.5,
          ...ears(30),
          ...lids(0.14),
          lean: 3.2,
          eyes: 1.2,
          well: 1,
          grin: -0.6,
          lookY: 0.6,
        },
        "io",
      ],
      [
        4.4,
        0.7,
        {
          ...ears(8),
          eyes: 1.1,
          well: 0.6,
          grin: 0.5,
          reach: 0.5,
          size: 1.05,
          roll: 5,
          blush: 0.75,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.6, 3.2, 0.35);
      p.wag += 0.8 * k * wave(t - 1.6, 0.8);
      p.yaw += 5 * k * wave(t - 1.6, 0.8);
    },
  },
  // It was sure it was here. It goes back over the same place, and looks at you, and goes over it again.
  confused: {
    seconds: 6.2,
    held: 1.3,
    blinks: [2.1],
    keys: [
      [
        0.3,
        0.5,
        {
          roll: -15,
          earL: 30,
          earR: -16,
          lookX: -0.3,
          lookY: 0.6,
          grin: -0.1,
          lidR: 0.26,
          eyes: 1.1,
          nose: 0.3,
        },
      ],
      [
        2.4,
        0.45,
        { yaw: 17, y: 8, wag: 0.7, reach: 0.9, pitch: -6, grin: 0, ...ears(12), ...lids(0.15) },
        "io",
      ],
      [
        3.7,
        0.45,
        {
          roll: 14,
          earR: 30,
          earL: -16,
          lookX: 0.3,
          lookY: 0.6,
          grin: -0.3,
          lidL: 0.26,
          eyes: 1.1,
          nose: 0.3,
        },
        "io",
      ],
      [5.2, 0.4, { grin: 1, blush: 0.95 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 2.6, 3.7, 4.2, 1.6);
      p.turnR += 38 * span(t, 4.3, 4.8, 0.13);
    },
  },
  // Its bed is made. One yawn that shows everything, one turn, and its nose goes under.
  sleepy: {
    seconds: 8.4,
    held: 6.2,
    blinks: [],
    keys: [
      [0.3, 0.9, { ...lids(0.6), y: 4, pitch: -4, ...ears(14), grin: 0.3 }, "io"],
      [
        1.6,
        0.4,
        {
          ...lids(1),
          pitch: 12,
          y: -2,
          nose: 0.6,
          mouth: 1,
          tongue: 0.4,
          grin: 0.5,
          ...ears(26),
          fluff: 0.5,
        },
        "io",
      ],
      [3, 0.5, { ...lids(0.7), yaw: -14, y: 4, ...ears(16), grin: 0.4 }, "io"],
      [
        4.1,
        0.9,
        {
          ...lids(1),
          y: 6,
          pitch: -14,
          roll: -8,
          x: -1,
          size: 0.96,
          nose: -0.4,
          ...ears(26),
          grin: 0.7,
          blush: 0.7,
          fluff: 0.05,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(5, 5.5, t) * (1 - ramp(7.9, 8.4, t)),
        b = Math.sin((t - 5) * 2);
      p.y -= 1.8 * k * b;
      p.fluff += 0.2 * k * Math.max(0, b);
      p.nose += 0.15 * k * Math.max(0, -b);
    },
  },
};

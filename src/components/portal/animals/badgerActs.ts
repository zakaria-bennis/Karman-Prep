// The badger's feelings, on the same sixteen moments as Karman's, each in a badger's own way: low to the ground, busy, and nose
// first. It can hardly see, so it comes right up to things. It digs with its snout, it wears the earth proudly, it scratches
// itself in the evening like nobody is there, it airs its bed, and its fur stands on end when it is surprised.
import type { BadgerPose as Pose } from "./badger";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";

const ears = (v: number, t = 0) => ({ earL: v, earR: v, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** Its nose works: little quick pulls up and to both sides. */
const sniff = (p: Pose, t: number, a: number, b: number, hz = 3.2, k = 1) => {
  const v = k * span(t, a, b, 0.2);
  p.nose += v * 0.32 * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
  p.wag += v * 0.2 * wave(t - a, hz / 2);
};
/** Digging: the head goes down and forward, and throws the earth up, `hz` times a second. */
const dig = (p: Pose, t: number, a: number, b: number, hz = 2.6, k = 1) => {
  const v = k * span(t, a, b, 0.18),
    s = wave(t - a, hz);
  p.y += v * (6 + 4 * s);
  p.pitch += v * (-7 + 9 * s);
  p.nose += v * 0.5 * s;
  p.roll += v * 3 * wave(t - a, hz / 2);
};
/** It shakes itself: the head one way, the fur the other. */
const shake = (p: Pose, t: number, a: number, b: number, hz = 5.4, k = 1) => {
  const v = k * span(t, a, b, 0.18);
  p.roll += 10 * v * wave(t - a, hz);
  p.fluff += 0.6 * v;
  p.earL += 22 * v * wave(t - a - 0.05, hz);
  p.earR -= 22 * v * wave(t - a - 0.05, hz);
};

export const BADGER_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: its nose arrives first, and knows you before its eyes do.
  glad: {
    seconds: 5.2,
    held: 2.5,
    blinks: [1.5, 4.5],
    keys: [
      [
        0.2,
        0.45,
        { y: 5, pitch: 6, nose: 0.9, reach: 0.6, grin: 0.3, ...ears(-14), eyes: 0.96 },
        "io",
      ],
      [
        1.75,
        0.3,
        { y: -7, pitch: -2, smile: 1, blush: 1, grin: 1.5, mouth: 0.4, fluff: 0.45, ...ears(-6) },
      ],
      [3.5, 0.5, { grin: 1.2, blush: 0.8, roll: -4 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.6, 1.7, 3.4, 1.4);
      for (const a of [2.1, 2.5, 2.9])
        p.roll += 6 * span(t, a, a + 0.36, 0.15) * (a === 2.5 ? -1 : 1);
    },
  },
  // Its nose is on a trail, close to the ground, all the way over there. It ends at you.
  curious: {
    seconds: 6.2,
    held: 1.9,
    blinks: [2.7],
    keys: [
      [
        0.3,
        0.55,
        {
          yaw: -22,
          wag: -0.7,
          reach: 1,
          y: 8,
          pitch: -5,
          roll: -4,
          lookX: -0.5,
          grin: 0.3,
          ...ears(8),
          turnL: 30,
        },
        "io",
      ],
      [
        1.4,
        1.5,
        {
          yaw: 20,
          wag: 0.7,
          reach: 1,
          y: 8,
          pitch: -5,
          roll: 4,
          lookX: 0.5,
          grin: 0.3,
          ...ears(8),
          turnR: 30,
        },
        "io",
      ],
      [
        3.4,
        0.6,
        { size: 1.16, y: 6, reach: 0.9, nose: 0.4, eyes: 1.14, grin: 0.5, ...ears(-16) },
        "io",
      ],
      [5, 0.45, { grin: 1.3, blush: 0.8, size: 1.03 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.7, 3.2, 4.2, 1.5);
      sniff(p, t, 3.9, 4.8, 3.4, 1);
    },
  },
  // It turns the thing over with its snout, this way, that way, and grumbles about it.
  thinking: {
    seconds: 6.6,
    held: 2.6,
    blinks: [3.8],
    keys: [
      [
        0.3,
        0.6,
        {
          pitch: -6,
          y: 4,
          lookY: 0.7,
          lookX: -0.5,
          wag: -0.6,
          grin: -0.1,
          lidL: 0.3,
          earL: -8,
          earR: 16,
          blush: 0.35,
        },
        "io",
      ],
      [
        2.9,
        0.6,
        {
          pitch: -6,
          y: 4,
          lookY: 0.7,
          lookX: 0.5,
          wag: 0.6,
          grin: -0.1,
          lidR: 0.3,
          earR: -8,
          earL: 16,
          blush: 0.35,
        },
        "io",
      ],
      [5.4, 0.45, { pitch: 3, grin: 1, eyes: 1.06, ...ears(-12) }],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 5.2, 0.4);
      p.mouth +=
        0.09 * k * Math.max(0, wave(t, 3.1)) * span(t, 1.4, 2.3, 0.1) +
        0.09 * k * Math.max(0, wave(t, 3.1)) * span(t, 3.9, 4.8, 0.1);
      p.roll += 5 * k * wave(t - 1, 0.24);
    },
  },
  // It digs. Steady, one after the other, and stops only to look at how far it is.
  focused: {
    seconds: 6,
    held: 4.05,
    blinks: [3.4],
    keys: [
      [
        0.3,
        0.5,
        {
          y: 4,
          pitch: -6,
          ...lids(0.14),
          lean: 0.6,
          low: 0.16,
          eyes: 1.05,
          grin: 0.5,
          ...ears(20),
          earth: 0.4,
        },
        "io",
      ],
      [
        3,
        0.4,
        {
          y: -2,
          pitch: 1,
          ...lids(0.08),
          low: 0.12,
          lean: 0.4,
          grin: 0.8,
          ...ears(-10),
          earth: 1,
          size: 1.05,
        },
      ],
      [4.9, 0.45, { grin: 1.1, earth: 0.8 }],
    ],
    moves: (t, p) => {
      dig(p, t, 0.8, 2.9, 2.2, 0.9);
      sniff(p, t, 3.6, 4.6, 2.6, 0.8);
    },
  },
  // Evening outside the burrow. It lets its chin down, and its fur, and listens to the wood.
  calm: {
    seconds: 8,
    held: 2.6,
    blinks: [],
    slow: [6.8],
    keys: [
      [
        0.3,
        1.1,
        { ...lids(1), y: 5, pitch: 3, grin: 0.8, ...ears(6), blush: 0.6, nose: 0.3 },
        "io",
      ],
      [6.1, 1, { grin: 0.9 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.1, 6.2, 0.6),
        b = Math.sin((t - 1.1) * 1.55);
      p.y -= 2.4 * k * b;
      p.nose += 0.3 * k * b;
      p.fluff += 0.35 * k * Math.max(0, b);
      p.turnL += 40 * span(t, 2.9, 3.6, 0.2);
      p.turnR += 40 * span(t, 4.4, 5.1, 0.2);
    },
  },
  // The first thing a badger does when it comes out at night: a scratch, long, and with its whole heart.
  stretch: {
    seconds: 5.8,
    held: 1.7,
    blinks: [],
    keys: [
      [
        0.3,
        0.45,
        {
          pitch: 10,
          roll: 15,
          x: 2,
          y: -3,
          smile: 1,
          grin: 1,
          mouth: 0.3,
          tongue: 0.5,
          earL: 24,
          earR: -10,
          blush: 0.7,
        },
        "io",
      ],
      [
        2.3,
        0.45,
        {
          pitch: 10,
          roll: -15,
          x: -2,
          y: -3,
          smile: 1,
          grin: 1,
          mouth: 0.3,
          tongue: 0.5,
          earR: 24,
          earL: -10,
          blush: 0.7,
        },
        "io",
      ],
      [3.9, 0.35, { grin: 0.7, ...lids(0.3) }, "io"],
      [4.8, 0.4, { grin: 1.2, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.75, 2.3, 0.15) + span(t, 2.75, 3.85, 0.15);
      p.roll += 3.4 * k * wave(t, 7);
      p.y += 1.6 * k * wave(t, 7);
      p.fluff += 0.5 * k;
      shake(p, t, 4, 4.75, 5.4, 0.7);
    },
  },
  // Its nose hits on something. It digs, twice, and comes up with it all over its face.
  idea: {
    seconds: 5.4,
    held: 2.35,
    blinks: [4.4],
    keys: [
      [0.2, 0.25, { nose: 1, eyes: 1.14, ...ears(-24), grin: 0.2, y: -3 }],
      [
        0.75,
        0.25,
        {
          y: 7,
          pitch: -8,
          grin: 0.3,
          ...ears(14),
          ...lids(0.12),
          lean: 0.6,
          eyes: 1.05,
          earth: 0.6,
        },
        "io",
      ],
      [
        1.75,
        0.24,
        {
          y: -13,
          pitch: 8,
          nose: 0.5,
          eyes: 1.2,
          grin: 1.4,
          mouth: 0.55,
          earth: 1,
          ...ears(-20),
          blush: 0.9,
        },
      ],
      [3.6, 0.4, { smile: 1, grin: 1.3, earth: 0.9, blush: 0.9 }],
    ],
    moves: (t, p) => {
      dig(p, t, 0.8, 1.72, 3.2, 0.9);
      p.y += hop(t, 1.78, 0.4, 7);
    },
  },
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

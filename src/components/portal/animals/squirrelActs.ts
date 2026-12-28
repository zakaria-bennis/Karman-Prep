// The squirrel's feelings, on the same sixteen moments as Karman's, each in a squirrel's own way: fast, then perfectly still.
// It darts and stops dead, fills one cheek and then the other, scolds, digs, forgets where it was, and has one acorn.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { SquirrelPose as Pose } from "./squirrel";

const ears = (v: number, t = 12) => ({ earL: v, earR: v, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
const cheeks = (v: number) => ({ cheekL: v, cheekR: v });
/** Its teeth go very fast. */
const nibble = (p: Pose, t: number, a: number, b: number, k = 1, hz = 8) => {
  const v = k * span(t, a, b, 0.12);
  p.mouth += 0.16 * v * (0.5 + 0.5 * wave(t, hz));
  p.nose += 0.3 * v * wave(t, hz);
  p.cheekL += 0.07 * v * wave(t, hz / 2);
  p.cheekR -= 0.07 * v * wave(t, hz / 2);
};
const sniff = (p: Pose, t: number, a: number, b: number) => {
  const v = span(t, a, b, 0.15);
  p.nose += 0.45 * v * wave(t, 5);
};
/** Something goes into a cheek: it bulges at once. */
const stuff = (p: Pose, t: number, a: number) => {
  const v = span(t, a, a + 0.24, 0.08);
  p.sx += 0.05 * v;
  p.sy -= 0.05 * v;
  p.pitch += 4 * v;
};

export const SQUIRREL_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: here, no, here. It stops dead, sees you, and up go the tufts.
  glad: {
    seconds: 5,
    held: 1.95,
    blinks: [3.4],
    keys: [
      [0.15, 0.14, { x: -10, yaw: -20, y: 3, ...ears(20), lookX: -0.4 }, "out"],
      [0.6, 0.14, { x: 9, yaw: 18, y: 1, ...ears(18), lookX: 0.4 }, "out"],
      [1.1, 0.16, { y: -8, ...ears(4), eyes: 1.12, fluff: 0.4, grin: 1.2 }, "out"],
      [1.6, 0.25, { y: -3, smile: 1, blush: 1, grin: 1.6, mouth: 0.42, ...ears(16) }],
      [3.1, 0.35, { roll: 6, grin: 1.3, blush: 0.85 }],
    ],
    moves: (t, p) => {
      for (const a of [2.05, 2.35, 2.65]) p.y += hop(t, a, 0.24, 5);
    },
  },
  // Three looks, each sudden, each perfectly still.
  curious: {
    seconds: 5.6,
    held: 2.35,
    blinks: [1.5, 4.7],
    keys: [
      [
        0.2,
        0.14,
        { yaw: -26, x: -4, earL: 4, turnL: 40, earR: 20, lookX: -0.6, eyes: 1.06, grin: 0.5 },
        "out",
      ],
      [
        1.8,
        0.14,
        { roll: 24, y: 2, yaw: 8, earR: 4, turnR: 40, earL: 20, lookY: 0.5, eyes: 1.1, grin: 0.5 },
        "out",
      ],
      [3.3, 0.16, { size: 1.15, y: 5, ...ears(2, 0), eyes: 1.14, grin: 1.2 }, "out"],
    ],
    moves: (t, p) => {
      for (const [a, b] of [
        [0.5, 1.6],
        [2.1, 3.1],
        [3.7, 4.6],
      ])
        sniff(p, t, a, b);
    },
  },
  // It thinks with its teeth, round and round the acorn, stops, looks up, and goes on.
  thinking: {
    seconds: 6.4,
    held: 2.75,
    blinks: [4.9],
    keys: [
      [
        0.25,
        0.25,
        { nut: 1, y: 3, pitch: -7, lookY: -0.5, ...ears(18), grin: 0.6, blush: 0.4 },
        "io",
      ],
      [
        2.2,
        0.16,
        {
          nut: 1,
          pitch: 4,
          yaw: 11,
          roll: -7,
          lookX: 0.5,
          lookY: 1,
          earL: 6,
          turnR: 36,
          grin: 0.4,
        },
        "out",
      ],
      [
        3.5,
        0.2,
        { nut: 1, y: 3, pitch: -7, lookY: -0.5, ...ears(18), grin: 0.6, blush: 0.4 },
        "io",
      ],
      [5.2, 0.2, { nut: 0, cheekR: 0.55, grin: 1.3, ...ears(8) }, "out"],
    ],
    moves: (t, p) => {
      nibble(p, t, 0.6, 2.1);
      nibble(p, t, 3.75, 5.1);
    },
  },
  // Quite still. Then a little nearer, and quite still.
  focused: {
    seconds: 5.4,
    held: 3,
    blinks: [],
    keys: [
      [
        0.25,
        0.16,
        {
          pitch: -7,
          y: 4,
          size: 1.02,
          ...ears(5, 0),
          ...lids(0.22),
          lean: -0.9,
          low: 0.14,
          grin: 0.1,
          lookY: 0.2,
        },
        "out",
      ],
      [
        1.6,
        0.13,
        {
          pitch: -8,
          y: 5,
          size: 1.07,
          ...ears(4, 0),
          ...lids(0.25),
          lean: -1,
          low: 0.16,
          grin: 0.1,
          lookY: 0.2,
        },
        "out",
      ],
      [
        2.7,
        0.13,
        {
          pitch: -9,
          y: 6,
          size: 1.12,
          ...ears(3, 0),
          ...lids(0.28),
          lean: -1.1,
          low: 0.18,
          grin: 0.1,
          lookY: 0.2,
        },
        "out",
      ],
      [4.3, 0.3, { grin: 1.3 }],
    ],
    moves: (t, p) => {
      p.lookX += 0.5 * span(t, 3.1, 4, 0.2) * wave(t - 3.1, 1.1);
    },
  },
  // High in a tree, in a little wind.
  calm: {
    seconds: 8,
    held: 2.4,
    blinks: [],
    slow: [6.8],
    keys: [
      [0.4, 0.9, { ...lids(1), y: 2, grin: 1.2, ...ears(32), blush: 0.7, ...cheeks(0.2) }, "io"],
      [6.2, 0.8, { grin: 1.2 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 6.4, 0.9),
        u = t * 1.25;
      p.roll += 7 * k * Math.sin(u);
      p.x += 7 * k * Math.sin(u);
      p.y += 1.6 * k * Math.cos(u * 2);
      p.cheekL += 0.12 * k * Math.sin(u * 1.3);
      p.cheekR += 0.12 * k * Math.sin(u * 1.3);
    },
  },
  // A break is for eating. One here, one there, one more here. One more. It fits.
  stretch: {
    seconds: 6.2,
    held: 3.75,
    blinks: [4.6],
    keys: [
      [0.35, 0.12, { cheekL: 0.55, roll: -4, grin: 0.6 }, "out"],
      [1.05, 0.12, { cheekL: 0.55, cheekR: 0.55, roll: 4, grin: 0.5 }, "out"],
      [1.75, 0.12, { cheekL: 1.15, cheekR: 0.55, roll: -5, grin: 0.3, eyes: 1.05 }, "out"],
      [2.45, 0.12, { ...cheeks(1.2), roll: 3, grin: 0.1, eyes: 1.14, ...ears(6), y: 2 }, "out"],
      [3.3, 0.35, { ...cheeks(1.25), smile: 1, grin: 1, blush: 1, ...ears(24), y: 3 }],
      [5.2, 0.4, { ...cheeks(0.35), grin: 1.3, blush: 0.9 }, "io"],
    ],
    moves: (t, p) => {
      for (const a of [0.33, 1.03, 1.73, 2.43]) stuff(p, t, a);
      nibble(p, t, 3.6, 5.1, 0.7, 5);
    },
  },
  // That is where it was. Down, and up again with it.
  idea: {
    seconds: 5.4,
    held: 2.35,
    blinks: [4.4],
    keys: [
      [0.2, 0.13, { ...ears(0, 0), eyes: 1.2, y: -9, fluff: 0.7, lookY: 0.7, grin: 0.9 }, "out"],
      [
        1.1,
        0.16,
        { y: 16, x: 4, pitch: -16, sy: 0.92, ...ears(40), ...lids(0.3), grin: 0.4 },
        "io",
      ],
      [
        1.75,
        0.2,
        { nut: 1, y: -10, pitch: 5, ...ears(3), eyes: 1.14, blush: 0.9, fluff: 0.4, grin: 1.2 },
        "out",
      ],
      [3, 0.3, { nut: 1, y: -2, smile: 1, blush: 1, ...ears(16), grin: 1.4 }],
      [4.3, 0.25, { cheekL: 0.55, grin: 1.4, blush: 0.9 }, "out"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.15, 1.75, 0.1);
      p.x += 2.4 * k * wave(t, 9);
      stuff(p, t, 4.28);
    },
  },
  // Round the trunk and round the trunk. It cannot be followed.
  joy: {
    seconds: 5.4,
    held: 1.25,
    blinks: [4.8],
    keys: [
      [0.15, 0.2, { smile: 1, blush: 1, grin: 1.7, mouth: 0.6, ...ears(14), fluff: 0.4 }],
      [3.9, 0.4, { grin: 1.5, blush: 0.95 }],
    ],
    moves: (t, p) => {
      [0.5, 0.98, 1.46, 1.94, 2.42, 2.9, 3.38].forEach((a, i, all) => {
        const way = i % 2 ? -1 : 1,
          next = all[i + 1] ?? 3.86,
          k = ramp(a, a + 0.24, t) * (1 - ramp(next, next + 0.24, t));
        p.x += way * 14 * k;
        p.roll += way * 11 * k;
        p.yaw += way * 15 * k;
        p.y += hop(t, a, 0.3, 13);
      });
    },
  },
  // Both cheeks full to the brim, and it would like that to be noticed.
  proud: {
    seconds: 5.8,
    held: 1.5,
    blinks: [],
    keys: [
      [
        0.25,
        0.4,
        {
          ...cheeks(1.2),
          pitch: 11,
          y: -8,
          ...lids(1),
          ...ears(8),
          grin: 0.9,
          blush: 0.9,
          sy: 1.03,
        },
      ],
      [
        2.1,
        0.16,
        {
          ...cheeks(1.2),
          pitch: 6,
          yaw: -17,
          y: -7,
          lidL: 0.15,
          lidR: 0.15,
          ...ears(6),
          grin: 0.9,
          blush: 0.9,
        },
        "out",
      ],
      [
        3.2,
        0.16,
        {
          ...cheeks(1.2),
          pitch: 6,
          yaw: 17,
          y: -7,
          lidL: 0.15,
          lidR: 0.15,
          ...ears(6),
          grin: 0.9,
          blush: 0.9,
        },
        "out",
      ],
      [4.4, 0.4, { ...cheeks(0.7), smile: 1, y: -2, grin: 1.4, blush: 1 }],
    ],
  },
  // Not there. So it digs somewhere else, with everything it has.
  again: {
    seconds: 5.8,
    held: 0.95,
    blinks: [],
    keys: [
      [
        0.25,
        0.4,
        {
          y: 6,
          pitch: -10,
          ...ears(58, 40),
          grin: -0.7,
          ...lids(0.15),
          lean: 3.2,
          eyes: 1.05,
          well: 0.5,
          lookY: -0.3,
        },
        "io",
      ],
      [1.6, 0.14, { size: 1.06, ...ears(4, 0), ...lids(0.2), lean: -1.2, grin: 0.8, y: -2 }, "out"],
      [2.3, 0.18, { y: 15, pitch: -17, sy: 0.93, ...ears(44), ...lids(0.45), grin: 0.4 }, "io"],
      [
        3.7,
        0.18,
        {
          nut: 1,
          size: 1.08,
          y: -7,
          pitch: 3,
          ...ears(4),
          ...lids(0.12),
          lean: -0.8,
          blush: 0.9,
          grin: 1.2,
          fluff: 0.5,
        },
        "out",
      ],
      [5, 0.25, { cheekR: 0.55, grin: 1.4, blush: 0.8 }, "out"],
    ],
    moves: (t, p) => {
      const k = span(t, 2.45, 3.68, 0.14);
      p.y += 4 * k * wave(t, 6.5);
      p.x += 3 * k * wave(t, 3.2);
      p.fluff += 0.4 * k;
    },
  },
  // It has one acorn. It is for you.
  okay: {
    seconds: 6.6,
    held: 2.6,
    blinks: [1.6, 4.5],
    keys: [
      [
        0.3,
        0.45,
        {
          nut: 1,
          y: 3,
          pitch: -5,
          ...ears(30),
          eyes: 1.06,
          lookY: 0.4,
          blush: 0.8,
          grin: 0.8,
          lean: 0.8,
        },
        "io",
      ],
      [
        1.9,
        0.5,
        {
          nut: 1.12,
          size: 1.13,
          y: 5,
          roll: 9,
          ...ears(24),
          eyes: 1.12,
          lookY: 0.4,
          blush: 1,
          grin: 1,
          lean: 0.6,
        },
        "io",
      ],
      [4.8, 0.5, { smile: 1, roll: 5, grin: 1.4, blush: 1 }],
    ],
    moves: (t, p) => {
      for (const a of [3, 3.4]) {
        const v = span(t, a, a + 0.3, 0.12);
        p.size += 0.035 * v;
        p.pitch += 4 * v;
      }
    },
  },
  // It was holding an acorn.
  amazed: {
    seconds: 5.6,
    held: 1.75,
    blinks: [3.1, 3.35],
    keys: [
      [0.1, 0.16, { nut: 1, grin: 0.8 }, "out"],
      [0.8, 0.12, { nut: 1, eyes: 1.24, y: -8, ...ears(0, 0), fluff: 1, grin: 0 }, "out"],
      [
        1.15,
        0.2,
        { nut: 1, eyes: 1.26, y: -6, ...ears(1, 0), fluff: 1, mouth: 1, grin: 0.1 },
        "out",
      ],
      [
        2.8,
        0.2,
        { eyes: 1.18, y: 2, size: 1.08, ...ears(6), mouth: 0.35, grin: 1.3, fluff: 0.3 },
        "io",
      ],
      [4.2, 0.35, { smile: 1, grin: 1.6, blush: 1, mouth: 0.3 }],
    ],
    moves: (t, p) => {
      if (t > 1.25 && t < 3.1) {
        const u = t - 1.25;
        p.fall = 95 * u * u;
        if (p.fall > 54) {
          p.nut = 0;
          p.fall = 0;
        }
      }
      const v = span(t, 0.85, 1.9, 0.1);
      p.x += 0.7 * v * wave(t, 14);
    },
  },
  // Two teeth, very large eyes, and it has not eaten since just now.
  hopeful: {
    seconds: 6,
    held: 1.7,
    blinks: [2.4, 2.65],
    keys: [
      [
        0.3,
        0.45,
        {
          y: 5,
          size: 0.96,
          pitch: -9,
          lookY: 1,
          eyes: 1.2,
          ...ears(46, 30),
          grin: 0.5,
          mouth: 0.14,
          lean: 1,
          blush: 0.9,
        },
        "io",
      ],
      [
        2.9,
        0.16,
        {
          y: 4,
          roll: 13,
          pitch: -7,
          lookY: 1,
          eyes: 1.24,
          ...ears(36, 30),
          grin: 0.7,
          mouth: 0.14,
          lean: 0.8,
          blush: 1,
        },
        "out",
      ],
      [4.5, 0.25, { y: -2, lookY: 0.7, eyes: 1.16, ...ears(8), grin: 1.6, blush: 1 }],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 2.3, 0.15) + span(t, 3.3, 4.3, 0.15);
      p.y -= 1.6 * k * Math.abs(wave(t, 3.4));
      sniff(p, t, 1, 4.3);
    },
  },
  // Not okay, and it is sorry for it: for once it does not hurry. Its tufts hang, and it shakes its head.
  stern: {
    seconds: 6,
    held: 1.25,
    blinks: [5],
    slow: [2.9],
    keys: [
      [
        0.3,
        0.6,
        {
          pitch: -6,
          y: 3,
          ...ears(56),
          ...lids(0.14),
          lean: 3.4,
          eyes: 1.1,
          well: 1,
          grin: -0.7,
          lookY: 0.4,
        },
        "io",
      ],
      [
        4.3,
        0.5,
        { earL: 22, earR: 4, eyes: 1.06, well: 0.6, grin: 0.5, roll: 6, blush: 0.8 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 2.8, 0.25);
      p.yaw += 13 * k * wave(t - 1.4, 1.35);
      p.earL += 5 * k * wave(t - 1.5, 1.35);
      p.earR -= 5 * k * wave(t - 1.5, 1.35);
      sniff(p, t, 3.3, 4.1);
    },
  },
  // Left of the oak. No. Under the. No.
  confused: {
    seconds: 6.2,
    held: 3.35,
    blinks: [2.1],
    keys: [
      [
        0.25,
        0.14,
        { yaw: -24, pitch: -9, lookX: -0.5, lookY: -0.7, earL: 40, earR: 8, grin: -0.2 },
        "out",
      ],
      [
        1.15,
        0.14,
        { yaw: 24, pitch: -9, lookX: 0.5, lookY: -0.7, earL: 8, earR: 40, grin: -0.2 },
        "out",
      ],
      [2.05, 0.14, { pitch: -16, y: 5, lookY: -1, ...ears(34), grin: -0.4 }, "out"],
      [
        2.95,
        0.3,
        {
          roll: 18,
          lookX: 0.3,
          lookY: 0.8,
          earL: 4,
          earR: 52,
          turnR: 40,
          lidR: 0.24,
          grin: -0.5,
          eyes: 1.08,
          cheekL: 0.25,
        },
      ],
      [5.1, 0.35, { grin: 1.4, blush: 1 }],
    ],
    moves: (t, p) => {
      p.earL += 14 * span(t, 4, 4.24, 0.08) + 14 * span(t, 4.4, 4.64, 0.08);
    },
  },
  // It is still eating. It is asleep. It is still eating.
  sleepy: {
    seconds: 8.4,
    held: 6.6,
    blinks: [],
    keys: [
      [0.3, 0.3, { nut: 1, ...lids(0.5), y: 3, pitch: -5, ...ears(28), grin: 0.7 }, "io"],
      [1.9, 0.8, { nut: 1, ...lids(1), y: 7, pitch: -12, roll: 5, ...ears(48), grin: 0.7 }, "io"],
      [3.4, 0.14, { nut: 1, ...lids(0.34), y: 0, ...ears(10), grin: 0.6, eyes: 1.04 }, "out"],
      [
        4.4,
        1,
        {
          nut: 1,
          ...lids(1),
          y: 8,
          pitch: -13,
          roll: 13,
          x: 3,
          ...ears(56),
          grin: 0.9,
          blush: 0.8,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      nibble(p, t, 0.6, 2, 1, 6);
      nibble(p, t, 3.6, 4.5, 0.9, 5);
      const k = span(t, 5.4, 8.4, 0.4),
        b = Math.sin((t - 5.4) * 2.2);
      p.y -= 1.7 * k * b;
      p.cheekL += 0.22 * k * Math.max(0, b);
      p.cheekR += 0.22 * k * Math.max(0, b);
    },
  },
};

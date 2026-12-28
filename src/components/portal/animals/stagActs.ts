// The stag's feelings, on the same sixteen moments as Karman's, each in its own way. It has seen a great many winters. It is
// slow, it carries a tree on its head, and now and then it forgets how dignified it is.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { StagPose as Pose } from "./stag";

const ears = (droop: number, t = 0) => ({ earL: droop, earR: droop, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** One breath in the cold, from `a`, and as long as `s` seconds. */
const breath = (p: Pose, t: number, a: number, s = 1.5) => {
  if (t > a && t < a + s) {
    p.mist = (t - a) / s;
    p.puff += span(t, a - 0.2, a + 0.5, 0.2);
  }
};

export const STAG_ACTS: Record<Feeling, Act<Pose>> = {
  // It lets its breath go, and nods to you, once, as one does to an old friend across a field.
  glad: {
    seconds: 5.8,
    held: 4,
    blinks: [1.3],
    keys: [
      [0.2, 0.5, { pitch: 6, y: -2, ...ears(-14), grin: 0.9 }, "io"],
      [1.6, 0.6, { pitch: -15, y: 6, smile: 1, ...ears(14, 24), grin: 1.1, blush: 0.6 }, "io"],
      [2.7, 0.5, { pitch: 5, y: -3, smile: 1, grin: 1.5, blush: 0.9, ...ears(-10) }],
      [4.9, 0.5, { grin: 1.3, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => breath(p, t, 0.5),
  },
  // Something very small is on the ground. It has to put its whole crown to one side to see.
  curious: {
    seconds: 6.4,
    held: 3.2,
    blinks: [2.3],
    keys: [
      [
        0.3,
        0.6,
        {
          roll: 11,
          y: 4,
          pitch: -5,
          lookY: -0.7,
          lookX: 0.4,
          eyes: 1.06,
          earL: -16,
          earR: 20,
          turnR: 50,
          turnL: 0,
        },
        "io",
      ],
      [
        2.7,
        0.6,
        {
          roll: -11,
          y: 4,
          pitch: -5,
          lookY: -0.7,
          lookX: -0.4,
          eyes: 1.1,
          earR: -16,
          earL: 20,
          turnL: 50,
          turnR: 0,
          size: 1.04,
          grin: 0.8,
        },
        "io",
      ],
      [4.8, 0.5, { grin: 1.4, blush: 0.7, eyes: 1.05, ...ears(-12) }],
    ],
    moves: (t, p) => {
      p.nose += 0.9 * span(t, 1.1, 2.5, 0.2) * Math.max(0, wave(t, 1.9));
      p.puff += 0.6 * span(t, 1.1, 2.5, 0.2);
    },
  },
  // All the way to the left. All the way to the right. It knows this valley, every tree of it. Then it is ready.
  thinking: {
    seconds: 7.2,
    held: 1.9,
    blinks: [2.6, 5.1],
    keys: [
      [
        0.3,
        0.9,
        {
          yaw: -24,
          pitch: 4,
          y: -2,
          lookX: -0.8,
          lookY: 0.3,
          earL: -12,
          earR: 10,
          turnR: 44,
          turnL: 0,
        },
        "io",
      ],
      [
        3,
        1.3,
        {
          yaw: 24,
          pitch: 4,
          y: -2,
          lookX: 0.8,
          lookY: 0.3,
          earR: -12,
          earL: 10,
          turnL: 44,
          turnR: 0,
        },
        "io",
      ],
      [5.7, 0.7, { pitch: -5, y: 1, grin: 1.2, blush: 0.6, ...ears(-8) }, "io"],
    ],
    moves: (t, p) => breath(p, t, 1.6),
  },
  // Through deep snow, one step and then the next. It does not hurry. It does not stop.
  focused: {
    seconds: 6.4,
    held: 2.35,
    blinks: [4.8],
    keys: [
      [
        0.3,
        0.6,
        { size: 1.05, pitch: -6, y: 3, ...ears(-18), low: 0.12, grin: 0.5, lean: 0.6 },
        "io",
      ],
      [5.4, 0.5, { grin: 1.2, blush: 0.6 }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.8, 5.3, 0.5),
        s = Math.PI * 2 * 0.5 * (t - 0.8);
      p.roll += 4 * v * Math.sin(s);
      p.x += 3 * v * Math.sin(s);
      p.y += 2.6 * v * Math.abs(Math.sin(s));
      breath(p, t, 1.4, 1.3);
      breath(p, t, 3.4, 1.3);
    },
  },
  // Fog in the morning. It is standing in it. That is all, and it is plenty.
  calm: {
    seconds: 8,
    held: 3.1,
    blinks: [],
    slow: [7.1],
    keys: [
      [0.3, 1.1, { ...lids(1), y: 2, pitch: 3, ...ears(14, 10), grin: 1, blush: 0.6 }, "io"],
      [6.4, 0.9, { grin: 1, blush: 0.5, lean: 1.6 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 6.4, 0.6),
        b = Math.sin((t - 1.4) * 1.6);
      p.y -= 1.4 * k * b;
      p.fluff += 0.3 * k * (0.5 + 0.5 * b);
      p.turnL += 40 * span(t, 4, 5, 0.4);
      breath(p, t, 2.2, 2);
      breath(p, t, 4.9, 2);
    },
  },
  // A tree, a good one, and an itch at the back of its neck. Then the whole mane, shaken out.
  stretch: {
    seconds: 6,
    held: 1.5,
    blinks: [],
    keys: [
      [0.3, 0.6, { roll: 13, x: 4, ...lids(1), grin: 1, ...ears(22, 20), lean: 1 }, "io"],
      [3, 0.35, { ...lids(1), pitch: -5, y: 3, grin: 0.9, fluff: 0.6 }, "io"],
      [4.6, 0.4, { grin: 1.4, blush: 0.8, eyes: 1.04, ...ears(-10) }],
    ],
    moves: (t, p) => {
      const r = span(t, 0.9, 2.9, 0.3);
      p.y -= 7 * r * wave(t - 0.9, 1.5);
      p.x += 2 * r * wave(t - 0.9, 1.5);
      const k = span(t, 3.2, 4.5, 0.2);
      p.roll += 11 * k * wave(t - 3.2, 3.2);
      p.earL += 22 * k * wave(t - 3.26, 3.2);
      p.earR -= 22 * k * wave(t - 3.26, 3.2);
      breath(p, t, 4.5, 1.2);
    },
  },
  // The sun comes over the hill. Its head goes up, and up, and there it is, all of it, in the light.
  idea: {
    seconds: 5.6,
    held: 2.6,
    blinks: [4.5],
    keys: [
      [0.2, 0.5, { pitch: -12, y: 6, lookY: 0.4, ...ears(14, 20), ...lids(0.1), lean: 1 }, "io"],
      [
        1.1,
        0.6,
        {
          pitch: 12,
          y: -8,
          eyes: 1.18,
          lookY: 0.8,
          ...ears(-28),
          grin: 1.4,
          mouth: 0.4,
          blush: 0.7,
          fluff: 0.7,
        },
      ],
      [3.6, 0.5, { smile: 1, grin: 1.5, blush: 0.9, ...ears(-10) }],
    ],
    moves: (t, p) => {
      breath(p, t, 1.3, 1.4);
      p.y += hop(t, 3.7, 0.34, 6);
    },
  },
  // It prances. It has not pranced for years. It looks round to see whether anybody saw, and does it again.
  joy: {
    seconds: 6.2,
    held: 1.05,
    blinks: [],
    keys: [
      [0.2, 0.3, { smile: 1, grin: 1.5, mouth: 0.4, blush: 0.9, ...ears(-14) }],
      [2.2, 0.25, { yaw: 17, lookX: 1, eyes: 1.12, grin: 0.4, blush: 0.9, ...ears(-26) }],
      [2.9, 0.3, { yaw: -17, lookX: -1, eyes: 1.12, grin: 0.4, blush: 0.9, ...ears(-26) }],
      [3.6, 0.3, { smile: 1, grin: 1.7, mouth: 0.55, blush: 1, ...ears(-14) }],
      [5.4, 0.4, { grin: 1.3, blush: 0.9 }],
    ],
    moves: (t, p) => {
      for (const [a, w] of [
        [0.6, 1],
        [1.05, -1],
        [1.5, 1],
        [3.8, -1],
        [4.25, 1],
        [4.7, -1],
      ] as const) {
        const v = span(t, a, a + 0.42, 0.18);
        p.y -= 9 * v;
        p.roll += w * 7 * v;
        p.earL += 14 * v;
        p.earR += 14 * v;
      }
    },
  },
  // It throws its head back and tells the whole valley. The valley tells it back.
  proud: {
    seconds: 6.6,
    held: 2.1,
    blinks: [],
    keys: [
      [0.3, 0.5, { pitch: -8, y: 5, lean: 1.6, puff: 1, fluff: 0.5, ...ears(6), grin: 0.8 }, "io"],
      [
        1.1,
        0.5,
        {
          pitch: 20,
          y: -4,
          ...lids(1),
          mouth: 0.95,
          grin: 0.7,
          fluff: 1.1,
          ...ears(24, 40),
          nose: 0.7,
        },
        "io",
      ],
      [
        3.4,
        0.5,
        {
          yaw: 14,
          y: -4,
          pitch: 5,
          lookX: 0.8,
          lookY: 0.4,
          eyes: 1.08,
          turnR: 0,
          turnL: 0,
          earR: -28,
          earL: -20,
          grin: 0.9,
          blush: 0.6,
        },
        "io",
      ],
      [4.6, 0.5, { y: -4, pitch: 7, smile: 1, grin: 1.6, blush: 1, fluff: 0.5, ...ears(-10) }],
      [5.8, 0.6, { grin: 1.2, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      p.mouth += 0.1 * span(t, 1.7, 3.3, 0.2) * wave(t, 5);
      breath(p, t, 1.5, 1.8);
    },
  },
  // It puts its antlers to a stone that will not move. It slips. It sets its feet again. The stone moves.
  again: {
    seconds: 6.4,
    held: 4.05,
    blinks: [],
    keys: [
      [0.25, 0.5, { pitch: -15, y: 5, ...ears(12, 30), lookY: 0.9, grin: 0.5, lean: 1 }, "io"],
      [
        1.5,
        0.3,
        {
          roll: 9,
          x: 4,
          y: 7,
          pitch: -4,
          eyes: 1.08,
          ...ears(26, 10),
          grin: -0.2,
          lean: 2.2,
          well: 0.3,
        },
        "out",
      ],
      [
        2.5,
        0.5,
        { pitch: -16, y: 4, size: 1.04, ...ears(-6, 20), lookY: 0.9, grin: 0.8, fluff: 0.4 },
        "io",
      ],
      [4.1, 0.5, { pitch: 6, y: -4, eyes: 1.08, ...ears(-20), grin: 1.5, blush: 0.8 }],
      [5.5, 0.5, { grin: 1.3, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      p.x += 1.2 * (span(t, 0.8, 1.5, 0.15) + span(t, 2.9, 4, 0.2)) * wave(t, 6);
      p.y -= 3 * ramp(2.9, 4, t) * (1 - ramp(4.1, 4.6, t));
      breath(p, t, 4.3, 1.4);
    },
  },
  // It stands over you like a tree, lowers its branches round you, and lets the weather go by.
  okay: {
    seconds: 7,
    held: 2.6,
    blinks: [],
    keys: [
      [
        0.3,
        0.8,
        { size: 1.03, y: 1, eyes: 1.05, lean: 1.4, grin: 0.9, blush: 0.6, ...ears(14, 10) },
        "io",
      ],
      [
        1.7,
        1,
        {
          size: 1.05,
          y: 5,
          pitch: -16,
          roll: 6,
          ...lids(1),
          grin: 1.2,
          blush: 0.8,
          ...ears(24, 20),
        },
        "io",
      ],
      [5.4, 0.7, { eyes: 1.04, grin: 1.3, blush: 0.8, lean: 1, ...ears(4) }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 2.7, 5.4, 0.5);
      p.y -= 1.3 * k * wave(t - 2.7, 0.34);
      breath(p, t, 3, 1.9);
    },
  },
  // It is far too dignified to be surprised. Its ears are not.
  amazed: {
    seconds: 6,
    held: 2.9,
    blinks: [1.3],
    keys: [
      [0.2, 0.18, { ...ears(-34) }, "out"],
      [1.6, 0.25, { ...ears(-34), eyes: 1.2, grin: 0.4 }, "out"],
      [
        2.4,
        0.3,
        { ...ears(-34), eyes: 1.28, y: -6, mouth: 0.8, grin: 0.3, fluff: 1, pitch: 4 },
        "out",
      ],
      [4, 0.5, { eyes: 1.1, grin: 1.6, mouth: 0.35, blush: 0.9, ...ears(-16) }],
    ],
    moves: (t, p) => {
      p.lookX += 0.8 * span(t, 0.7, 1.5, 0.15) * wave(t - 0.7, 1.2);
      breath(p, t, 3.2, 1.3);
    },
  },
  // It has been watching the edge of the hill since before dawn. Any moment now.
  hopeful: {
    seconds: 6.4,
    held: 2.2,
    blinks: [],
    slow: [2.9],
    keys: [
      [
        0.3,
        0.8,
        { pitch: 8, y: -4, lookY: 1, eyes: 1.16, ...ears(-22), grin: 0.8, lean: 1.4, blush: 0.6 },
        "io",
      ],
      [
        3.6,
        0.7,
        { pitch: 10, y: -7, lookY: 1, eyes: 1.22, ...ears(-30), grin: 1.4, lean: 1.4, blush: 0.9 },
        "io",
      ],
      [5.5, 0.6, { grin: 1.3, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      p.y -= 1.6 * span(t, 1.2, 3.4, 0.3) * wave(t - 1.2, 0.7);
      breath(p, t, 1.4, 1.5);
      breath(p, t, 4.1, 1.4);
    },
  },
  // Not okay. It bows its whole crown to you, down to the ground, and stays there until you look up.
  stern: {
    seconds: 7,
    held: 4.4,
    blinks: [],
    slow: [5.4],
    keys: [
      [0.3, 0.7, { eyes: 1.1, lean: 3, well: 0.9, grin: -0.4, ...ears(26, 16), y: 2 }, "io"],
      [1.5, 1, { pitch: -24, y: 9, ...lids(1), grin: -0.2, ...ears(36, 24), lean: 2 }, "io"],
      [
        3.6,
        0.8,
        {
          pitch: -9,
          y: 6,
          roll: -5,
          lookY: 1,
          eyes: 1.14,
          lean: 3,
          well: 1,
          grin: 0.4,
          ...ears(24, 10),
          blush: 0.6,
        },
        "io",
      ],
      [5.9, 0.7, { lean: 1.2, well: 0.3, grin: 1, blush: 0.7, ...ears(6) }, "io"],
    ],
    moves: (t, p) => breath(p, t, 2.5, 1.6),
  },
  // One of its points has caught in a branch. It pulls. It pulls the other way. It stands there as if it meant to.
  confused: {
    seconds: 6.6,
    held: 1.55,
    blinks: [4.3],
    keys: [
      [
        0.3,
        0.35,
        { roll: 13, lookX: -0.7, lookY: 1, eyes: 1.12, earL: -20, earR: 20, grin: 0.1 },
        "io",
      ],
      [
        2.2,
        0.35,
        { roll: -12, lookX: 0.7, lookY: 1, eyes: 1.12, earR: -20, earL: 20, grin: 0.1 },
        "io",
      ],
      [
        3.6,
        0.3,
        { yaw: 10, pitch: 6, y: -3, lookX: 0.9, lookY: 0.3, ...ears(-6), grin: 0.6, blush: 0.9 },
      ],
      [5.2, 0.5, { smile: 1, grin: 1.5, blush: 1, ...ears(4) }],
    ],
    moves: (t, p) => {
      const tug = (a: number, w: number) => {
        const v = span(t, a, a + 0.34, 0.12);
        p.roll += w * 6 * v;
        p.y += 3 * v;
      };
      tug(0.95, 1);
      tug(1.45, 1);
      tug(2.75, -1);
      tug(3.15, -1);
    },
  },
  // It sleeps on its feet. The crown is heavy. It goes to one side, is put right again, and goes to the other.
  sleepy: {
    seconds: 8.4,
    held: 5.8,
    blinks: [],
    keys: [
      [0.3, 0.8, { ...lids(0.45), lean: 1.4, ...ears(18, 10), grin: 0.7, y: 2 }, "io"],
      [1.3, 1, { ...lids(1), roll: 15, x: 2, y: 5, pitch: -7, ...ears(30, 20), grin: 0.7 }, "io"],
      [3.1, 0.3, { ...lids(0.3), lean: 1.6, roll: 0, y: 0, ...ears(-14), grin: 0.5, eyes: 1.04 }],
      [
        3.9,
        1.3,
        { ...lids(1), roll: -16, x: -2, y: 5, pitch: -9, ...ears(34, 20), grin: 1, blush: 0.6 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(5.2, 5.8, t) * (1 - ramp(7.8, 8.4, t));
      p.y -= 1.3 * k * Math.sin((t - 5.2) * 1.8);
      breath(p, t, 5.4, 2);
    },
  },
};

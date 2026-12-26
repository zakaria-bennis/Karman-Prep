// The tiger's feelings, on the same sixteen moments as Karman's, each in her own way. There is a fire in her. It is low when she
// is quiet and high when she is not, and it has never once gone out.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { TigerPose as Pose } from "./tiger";

const ears = (lean: number, t = 12) => ({ earL: lean, earR: lean, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** Her stripes burn between `a` and `b`, and flicker as a fire does. */
const burn = (p: Pose, t: number, a: number, b: number, k = 1, edge = 0.5) => {
  p.glow += k * span(t, a, b, edge);
  p.flick += (t - a) * 5 * (t > a && t < b ? 1 : 0);
};
/** Embers fly up from her, from `a`. */
const fly = (p: Pose, t: number, a: number, s = 1.9) => {
  if (t > a && t < a + s) p.spark = (t - a) / s;
};

export const TIGER_ACTS: Record<Feeling, Act<Pose>> = {
  // She comes up and rubs one cheek along you, and then the other. This is an honor.
  glad: {
    seconds: 5.6,
    held: 4,
    blinks: [],
    keys: [
      [
        0.2,
        0.4,
        { smile: 1, grin: 1.3, roll: 12, x: 4, yaw: -10, blush: 0.7, ...ears(22, 24) },
        "io",
      ],
      [
        1.2,
        0.8,
        { smile: 1, grin: 1.4, roll: -12, x: -4, yaw: 10, blush: 0.8, ...ears(22, 24) },
        "io",
      ],
      [2.9, 0.4, { smile: 1, grin: 1.7, mouth: 0.4, blush: 1, y: -3, ...ears(6, 4) }],
      [4.7, 0.5, { grin: 1.5, blush: 0.8, eyes: 1.04 }, "io"],
    ],
    moves: (t, p) => burn(p, t, 2.8, 5, 0.6),
  },
  // What is that? She goes down flat to be fair to it. It moves. So does she.
  curious: {
    seconds: 6,
    held: 3.9,
    blinks: [2.1],
    keys: [
      [
        0.3,
        0.5,
        { y: 6, pitch: -7, pupil: 0.95, eyes: 1.08, lookY: -0.4, ...ears(6, 0), grin: 0.6 },
        "io",
      ],
      [
        2.5,
        0.16,
        {
          y: 4,
          x: 5,
          roll: 9,
          yaw: 12,
          pupil: 1,
          eyes: 1.14,
          lookX: 0.7,
          ...ears(4, -4),
          grin: 0.8,
        },
        "out",
      ],
      [
        3.6,
        0.16,
        {
          y: 4,
          x: -5,
          roll: -9,
          yaw: -12,
          pupil: 1,
          eyes: 1.14,
          lookX: -0.7,
          ...ears(4, -4),
          grin: 1.1,
        },
        "out",
      ],
      [4.9, 0.4, { grin: 1.5, blush: 0.7, eyes: 1.05 }],
    ],
    moves: (t, p) => {
      p.roll += 2 * span(t, 1.3, 2.4, 0.2) * wave(t, 2.4);
      p.x += 1.6 * span(t, 1.3, 2.4, 0.2) * wave(t, 2.4);
    },
  },
  // The answer is walking up and down out there. Only her eyes go with it. Then they stop.
  thinking: {
    seconds: 6.8,
    held: 2.1,
    blinks: [3.4],
    keys: [
      [0.3, 0.6, { y: 5, pitch: -5, ...ears(20, 20), grin: 0.4, pupil: 0.55 }, "io"],
      [5, 0.3, { y: -2, pitch: 3, eyes: 1.12, pupil: 0.95, ...ears(4, 0), grin: 1.5, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.8, 4.8, 0.4);
      p.lookX += 1.1 * k * wave(t - 0.8, 0.42);
      p.yaw += 4 * k * wave(t - 1, 0.42);
      p.turnL += 14 * k * wave(t - 0.8, 0.42);
      p.turnR -= 14 * k * wave(t - 0.8, 0.42);
      burn(p, t, 5, 6.6, 0.7, 0.4);
    },
  },
  // In the long grass. Nothing of her moves. Her stripes grow bright, a little at a time.
  focused: {
    seconds: 6.4,
    held: 4,
    blinks: [2.2],
    keys: [
      [
        0.3,
        0.7,
        {
          size: 1.04,
          y: 4,
          pitch: -5,
          low: 0.14,
          ...ears(8, 0),
          grin: 0.6,
          lookY: 0.4,
          pupil: 0.6,
        },
        "io",
      ],
      [5.2, 0.5, { grin: 1.4, blush: 0.6 }],
    ],
    moves: (t, p) => {
      p.glow += 0.95 * ramp(0.9, 4.2, t) * (1 - ramp(5.2, 6.2, t));
      p.flick += t < 6.2 ? t * 3.4 : 0;
      const w = span(t, 4, 5, 0.2);
      p.x += 2 * w * wave(t, 3);
      p.roll += 2 * w * wave(t, 3);
    },
  },
  // Noon, a warm stone, and nowhere to be. The fire is low and even.
  calm: {
    seconds: 8,
    held: 3.4,
    blinks: [],
    slow: [7.1],
    keys: [
      [0.3, 1.1, { ...lids(1), y: 3, pitch: 3, ...ears(24, 24), grin: 1.4, blush: 0.7 }, "io"],
      [6.4, 0.9, { grin: 1.3, blush: 0.6, lean: 1.4 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 6.4, 0.6),
        b = Math.sin((t - 1.4) * 1.6);
      p.y -= 1.4 * k * b;
      p.ruff += 0.25 * k * (0.5 + 0.5 * b);
      p.glow += k * (0.26 + 0.16 * b);
      p.roll += 1.6 * k * Math.sin((t - 1.4) * 0.8);
      p.earL -= 14 * span(t, 4.1, 4.4, 0.12);
    },
  },
  // A yawn with the whole of her in it. You can see the entire tongue. She closes it as if nothing had happened.
  stretch: {
    seconds: 6,
    held: 1.75,
    blinks: [],
    keys: [
      [0.3, 0.6, { y: 5, sx: 1.05, sy: 0.94, ...lids(1), ...ears(30, 30), grin: 1 }, "io"],
      [
        1.2,
        0.5,
        {
          y: -4,
          pitch: 14,
          sx: 0.98,
          sy: 1.04,
          ...lids(1),
          mouth: 1,
          tongue: 0.75,
          ...ears(42, 40),
          grin: 0.9,
        },
        "io",
      ],
      [2.9, 0.3, { eyes: 1.06, grin: 1, lean: 2.2, ...ears(10, 6) }, "io"],
      [3.6, 0.2, { ...lids(1), ruff: 0.9, grin: 1.1, ...ears(28, 20) }, "io"],
      [4.7, 0.4, { grin: 1.5, blush: 0.8 }],
    ],
    moves: (t, p) => {
      const k = span(t, 3.6, 4.7, 0.16);
      p.roll += 10 * k * wave(t - 3.6, 4.2);
      p.earL += 16 * k * wave(t - 3.66, 4.2);
      p.earR -= 16 * k * wave(t - 3.66, 4.2);
    },
  },
  // It catches. You can see it catch: every stripe she has, and then the air over her.
  idea: {
    seconds: 5.4,
    held: 1.75,
    blinks: [4.5],
    keys: [
      [0.2, 0.4, { y: 5, pitch: -5, lookY: 0.7, ...ears(24, 16), grin: 0.5, pupil: 0.5 }, "io"],
      [
        0.95,
        0.22,
        {
          y: -9,
          pitch: 6,
          eyes: 1.2,
          pupil: 1,
          ...ears(0, -6),
          grin: 1.7,
          mouth: 0.5,
          blush: 0.8,
          ruff: 0.7,
        },
      ],
      [3.2, 0.4, { smile: 1, grin: 1.7, blush: 1, y: -2, ...ears(8, 4) }],
    ],
    moves: (t, p) => {
      burn(p, t, 0.8, 4.6, 1, 0.3);
      fly(p, t, 1);
      p.y += hop(t, 1.9, 0.34, 6);
    },
  },
  // She has it! She throws it up and catches it, and throws it up again.
  joy: {
    seconds: 5.8,
    held: 2.05,
    blinks: [],
    keys: [
      [0.2, 0.25, { smile: 1, grin: 1.8, mouth: 0.6, blush: 1, ...ears(6, 0) }],
      [4.6, 0.5, { grin: 1.6, blush: 0.9, eyes: 1.05 }],
    ],
    moves: (t, p) => {
      burn(p, t, 0.4, 5, 0.9, 0.4);
      fly(p, t, 1.1);
      fly(p, t, 3);
      for (const [a, w] of [
        [0.6, 1],
        [1.4, -1],
        [2.2, 1],
        [3, -1],
        [3.8, 1],
      ] as const) {
        const v = span(t, a, a + 0.66, 0.28);
        p.y -= 11 * v;
        p.pitch += 11 * v;
        p.roll += w * 10 * v;
        p.mouth += 0.3 * v;
      }
    },
  },
  // She meant to clear her throat. It comes out as the largest roar there has ever been. She is as surprised as you are.
  proud: {
    seconds: 6.6,
    held: 1.9,
    blinks: [4],
    keys: [
      [
        0.3,
        0.5,
        { pitch: -4, y: 4, ruff: 0.4, ...ears(14, 10), grin: 1, ...lids(0.1), lean: 1.2 },
        "io",
      ],
      [
        1.1,
        0.3,
        {
          pitch: 14,
          y: -5,
          ...lids(1),
          mouth: 1,
          tongue: 0.35,
          grin: 1,
          ruff: 1.2,
          size: 1.03,
          ...ears(30, 24),
        },
        "out",
      ],
      [
        3,
        0.25,
        { y: 1, eyes: 1.24, pupil: 1, grin: 0.4, ...ears(0, -8), ruff: 0.8, lookX: 0.5 },
        "out",
      ],
      [4.5, 0.4, { y: -4, pitch: 6, smile: 1, grin: 1.8, blush: 1, ruff: 0.4, ...ears(8, 4) }],
      [5.8, 0.5, { grin: 1.4, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      burn(p, t, 0.9, 5.8, 1, 0.4);
      fly(p, t, 1.2);
      fly(p, t, 4.4);
      const r = span(t, 1.3, 2.9, 0.2);
      p.x += 0.9 * r * wave(t, 9);
      p.mouth += 0.08 * r * wave(t, 7);
    },
  },
  // It got away. She watches where it went. Then she goes back for it, and it does not get away twice.
  again: {
    seconds: 7,
    held: 5.4,
    blinks: [],
    keys: [
      [0.2, 0.2, { y: -8, pitch: 5, x: 4, eyes: 1.08, mouth: 0.4, ...ears(4, 0) }, "out"],
      [0.6, 0.25, { y: 6, x: 5, roll: 9, ...lids(1), ...ears(34, 26), grin: 0 }, "out"],
      [
        1.5,
        0.5,
        { y: 4, yaw: 13, lookX: 0.9, eyes: 1.06, ...ears(20, 14), grin: 0.1, lean: 1.8, well: 0.3 },
        "io",
      ],
      [
        2.8,
        0.5,
        {
          y: 6,
          size: 1.04,
          pitch: -6,
          lookY: 0.5,
          pupil: 0.95,
          ...ears(6, 0),
          low: 0.1,
          grin: 0.8,
        },
        "io",
      ],
      [
        4.4,
        0.18,
        { y: -9, pitch: 7, eyes: 1.1, pupil: 1, mouth: 0.6, ...ears(0, -6), grin: 1.4, ruff: 0.6 },
        "out",
      ],
      [4.9, 0.35, { smile: 1, grin: 1.9, blush: 1, y: 1, ...ears(10, 6) }],
    ],
    moves: (t, p) => {
      p.glow += 0.9 * ramp(2.6, 4.2, t) * (1 - ramp(5.8, 6.8, t));
      p.flick += t < 6.8 ? t * 4 : 0;
      const w = span(t, 3.4, 4.35, 0.2);
      p.x += 2.4 * w * wave(t, 3);
      p.roll += 2.6 * w * wave(t, 3);
      fly(p, t, 4.45);
    },
  },
  // She lies down against you. She is as warm as a stove, and she is not going anywhere.
  okay: {
    seconds: 7,
    held: 3.9,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          size: 1.03,
          y: 1,
          eyes: 1.08,
          pupil: 0.95,
          lean: 1.4,
          grin: 1,
          blush: 0.6,
          ...ears(20, 14),
        },
        "io",
      ],
      [
        1.6,
        0.9,
        { size: 1.04, x: -3, y: 3, roll: -12, ...lids(1), grin: 1.5, blush: 0.9, ...ears(26, 20) },
        "io",
      ],
      [5.5, 0.7, { eyes: 1.04, pupil: 0.9, grin: 1.4, blush: 0.8, lean: 1 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 2.4, 5.5, 0.5),
        b = wave(t - 2.4, 0.34);
      p.y -= 1.3 * k * b;
      p.glow += span(t, 1.6, 6.2, 0.8) * (0.42 + 0.14 * b);
      p.flick += t < 6.2 ? t * 1.6 : 0;
    },
  },
  // Every stripe goes off at once. She did not know they could do that.
  amazed: {
    seconds: 6,
    held: 1.1,
    blinks: [2.5],
    keys: [
      [
        0.15,
        0.18,
        { y: -7, eyes: 1.28, pupil: 1, mouth: 0.8, grin: 0.5, ...ears(-2, -8), ruff: 1.1 },
        "out",
      ],
      [
        2.7,
        0.35,
        {
          yaw: 14,
          eyes: 1.2,
          pupil: 1,
          mouth: 0.4,
          grin: 0.8,
          lookX: 0.9,
          lookY: -0.5,
          ...ears(2, -4),
          ruff: 0.6,
        },
        "io",
      ],
      [4, 0.4, { eyes: 1.1, grin: 1.8, mouth: 0.45, blush: 1, ...ears(6, 0) }],
    ],
    moves: (t, p) => {
      burn(p, t, 0.2, 5.2, 1, 0.25);
      fly(p, t, 0.3);
    },
  },
  // A small steady light in the dark. She is looking at the door, and she has kept the fire in.
  hopeful: {
    seconds: 6.4,
    held: 2.6,
    blinks: [],
    slow: [3],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 4,
          pitch: -4,
          lookY: 1,
          eyes: 1.22,
          pupil: 1,
          lean: 1.5,
          ...ears(16, 8),
          grin: 0.9,
          blush: 0.6,
        },
        "io",
      ],
      [
        4,
        0.5,
        { y: -4, pitch: 3, lookY: 0.8, eyes: 1.2, pupil: 1, ...ears(2, -4), grin: 1.7, blush: 1 },
      ],
    ],
    moves: (t, p) => {
      p.glow += 0.42 * span(t, 0.8, 4, 0.5) + 0.85 * span(t, 3.9, 5.9, 0.4);
      p.flick += t < 5.9 ? t * 2.4 : 0;
    },
  },
  // Not okay. All her lights have gone down with yours. Then one comes back, and she holds it up for you.
  stern: {
    seconds: 7,
    held: 1.5,
    blinks: [],
    slow: [2.6],
    keys: [
      [
        0.3,
        0.8,
        {
          y: 7,
          pitch: -8,
          ...ears(44, 34),
          lean: 3,
          eyes: 1.12,
          pupil: 1,
          well: 1,
          grin: -0.6,
          lookY: 0.4,
        },
        "io",
      ],
      [
        3.4,
        0.8,
        {
          y: 3,
          roll: 7,
          ...ears(28, 18),
          lean: 2.4,
          eyes: 1.14,
          pupil: 1,
          well: 0.8,
          grin: 0.5,
          blush: 0.7,
          lookY: 0.7,
        },
        "io",
      ],
      [5.7, 0.7, { lean: 1.2, well: 0.3, grin: 1.2, blush: 0.8, eyes: 1.05 }, "io"],
    ],
    moves: (t, p) => {
      p.glow += 0.6 * ramp(3.3, 5, t) * (1 - ramp(6, 6.9, t));
      p.flick += t > 3.3 && t < 6.9 ? (t - 3.3) * 1.8 : 0;
    },
  },
  // Something lit up, just there, at the edge of her eye. It goes out when she looks. It is on the other side now.
  confused: {
    seconds: 6.6,
    held: 1.4,
    blinks: [3],
    keys: [
      [
        0.4,
        0.25,
        {
          yaw: 17,
          lookX: 1,
          lookY: -0.6,
          eyes: 1.12,
          earL: 10,
          turnL: 0,
          earR: 2,
          turnR: -10,
          grin: 0.4,
        },
        "out",
      ],
      [
        2.1,
        0.25,
        {
          yaw: -17,
          lookX: -1,
          lookY: -0.6,
          eyes: 1.12,
          earR: 10,
          turnR: 0,
          earL: 2,
          turnL: -10,
          grin: 0.4,
        },
        "out",
      ],
      [3.6, 0.35, { roll: 12, eyes: 1.08, ...ears(18, 10), grin: 0.2, lookY: 0.4 }, "io"],
      [5, 0.4, { smile: 1, grin: 1.7, blush: 1, ...ears(6, 2) }],
    ],
    moves: (t, p) => {
      burn(p, t, 0.15, 0.75, 0.8, 0.15);
      burn(p, t, 1.8, 2.45, 0.8, 0.15);
      burn(p, t, 4.9, 6.2, 0.7, 0.3);
    },
  },
  // The fire is banked for the night. It goes up a little and down a little, with her breath.
  sleepy: {
    seconds: 8.4,
    held: 6.2,
    blinks: [],
    keys: [
      [0.3, 0.8, { ...lids(0.45), lean: 1.5, y: 2, ...ears(26, 20), grin: 0.9 }, "io"],
      [
        1.3,
        0.45,
        { ...lids(1), pitch: 9, mouth: 0.8, tongue: 0.4, ...ears(34, 30), grin: 0.9 },
        "io",
      ],
      [
        2.8,
        1.2,
        {
          ...lids(1),
          y: 8,
          pitch: -11,
          roll: 9,
          size: 0.98,
          ...ears(32, 24),
          grin: 1.4,
          blush: 0.8,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(4, 4.7, t) * (1 - ramp(7.7, 8.4, t)),
        b = Math.sin((t - 4) * 1.8);
      p.y -= 1.4 * k * b;
      p.glow += k * (0.3 + 0.2 * b);
      p.earR -= 14 * span(t, 6.8, 7.1, 0.12);
    },
  },
};

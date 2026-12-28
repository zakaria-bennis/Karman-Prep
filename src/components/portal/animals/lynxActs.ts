// The lynx's feelings, on the same sixteen moments as Karman's, each in a cat's own way: with its pupils, with ears that listen
// one at a time, and mostly by holding still. A slow blink is the kindest thing it knows. It wiggles before it jumps, it washes
// when it is proud and when a jump went wrong, and it says "it's okay" with its cheek.
import type { Act, Feeling } from "./kinds";
import type { LynxPose as Pose } from "./lynx";
import { hop, ramp, span, wave } from "./play";

const ears = (out: number, t = 10) => ({ earL: out, earR: out, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** Before the jump: low, and the whole cat wiggles behind its eyes. */
const wiggle = (p: Pose, t: number, a: number, b: number, k = 1) => {
  const v = k * span(t, a, b, 0.2);
  p.x += 2.6 * v * wave(t - a, 3.4);
  p.roll += 3 * v * wave(t - a, 3.4);
};
/** It purrs: you can hardly see it. */
const purr = (p: Pose, t: number, a: number, b: number) => {
  const v = span(t, a, b, 0.5);
  p.y += 0.45 * v * wave(t, 11);
  p.ruff += 0.06 * v * wave(t, 11);
};
/** One flick of one ear. */
const flick = (p: Pose, t: number, a: number, side: "L" | "R") => {
  const v = span(t, a, a + 0.24, 0.1);
  if (side === "L") {
    p.earL += 20 * v;
    p.turnL += 34 * v;
  } else {
    p.earR += 20 * v;
    p.turnR += 34 * v;
  }
};
/** A lick: the tongue out and up, the head after it. */
const lick = (p: Pose, t: number, a: number) => {
  const v = span(t, a, a + 0.42, 0.16);
  p.tongue += v;
  p.mouth += 0.18 * v;
  p.pitch += 6 * v;
};

export const LYNX_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello, in cat: it sees you, its ears come round, and it shuts both eyes slowly. Then the head, for you to scratch.
  glad: {
    seconds: 5.4,
    held: 4,
    blinks: [],
    slow: [1.3],
    keys: [
      [0.2, 0.4, { ...ears(8, 0), pupil: 1, eyes: 1.08, y: -4, grin: 1.1 }, "io"],
      [
        2.7,
        0.4,
        { roll: -13, y: -1, x: 2, smile: 1, blush: 1, grin: 1.5, mouth: 0.25, ...ears(20, 16) },
      ],
      [4.5, 0.45, { grin: 1.2, blush: 0.8, pupil: 0.9 }],
    ],
    moves: (t, p) => {
      p.y -= 3 * span(t, 3, 4.4, 0.3) * wave(t - 3, 1.4);
    },
  },
  // Only one ear moves. Then the other. Then its eyes, and last of all, the lynx.
  curious: {
    seconds: 6.2,
    held: 3.9,
    blinks: [5.2],
    keys: [
      [0.3, 0.25, { turnR: 74, earR: 24 }, "out"],
      [1.1, 0.25, { turnR: 74, earR: 24, turnL: -34, earL: 6 }, "out"],
      [1.9, 0.35, { turnR: 60, earR: 22, turnL: -30, earL: 6, lookX: 1, pupil: 0.95 }, "io"],
      [
        2.7,
        0.6,
        { yaw: 23, lookX: 0.6, pupil: 1, eyes: 1.12, size: 1.04, grin: 0.4, ...ears(9, 0) },
        "io",
      ],
      [4.9, 0.5, { grin: 1.2, blush: 0.7, pupil: 0.85 }],
    ],
    moves: (t, p) => {
      p.nose += 0.7 * span(t, 3.6, 4.6, 0.2) * Math.max(0, wave(t, 2.6));
    },
  },
  // It looks at the thing from up there, and its ears go on thinking when the rest has stopped.
  thinking: {
    seconds: 6.6,
    held: 2.1,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.6,
        {
          roll: 7,
          yaw: -10,
          lookX: -0.8,
          lookY: 0.9,
          pupil: 0.4,
          grin: 0.2,
          earL: 14,
          earR: 20,
          blush: 0.3,
        },
        "io",
      ],
      [
        3.2,
        0.6,
        {
          roll: -7,
          yaw: 10,
          lookX: 0.8,
          lookY: 0.9,
          pupil: 0.4,
          grin: 0.2,
          earR: 14,
          earL: 20,
          blush: 0.3,
        },
        "io",
      ],
      [5.4, 0.35, { pupil: 1, grin: 1.2, eyes: 1.08, ...ears(9, 0) }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.9, 5.2, 0.3);
      p.turnL += 46 * k * Math.max(0, wave(t - 0.9, 0.42));
      p.turnR += 46 * k * Math.max(0, -wave(t - 0.9, 0.42));
      lick(p, t, 4.4);
    },
  },
  // Nothing moves but its eyes. It is not waiting: it is reading.
  focused: {
    seconds: 6,
    held: 2.4,
    blinks: [4.7],
    keys: [
      [
        0.3,
        0.7,
        { y: 6, pitch: -5, size: 1.05, pupil: 1, low: 0.12, grin: 0.5, ...ears(6, -6), blush: 0.3 },
        "io",
      ],
      [4.9, 0.45, { pupil: 0.8, grin: 1.1 }],
    ],
    moves: (t, p) => {
      const k = span(t, 1.1, 4.6, 0.25),
        line = ((t - 1.1) / 0.88) % 1;
      p.lookX += k * (-0.9 + 1.8 * line) * 0.9;
      wiggle(p, t, 3.7, 4.5, 0.5);
    },
  },
  // It has tucked everything in and closed its eyes in the sun. Come closer and you can hear it.
  calm: {
    seconds: 8,
    held: 3,
    blinks: [],
    slow: [7],
    keys: [
      [
        0.3,
        1.1,
        { ...lids(1), y: 4, pitch: 3, grin: 1.1, ...ears(22, 18), blush: 0.7, ruff: 0.15 },
        "io",
      ],
      [6.2, 0.9, { grin: 1.1, blush: 0.5 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.2, 6.2, 0.6),
        b = Math.sin((t - 1.2) * 1.5);
      p.y -= 1.8 * k * b;
      p.ruff += 0.2 * k * Math.max(0, b);
      purr(p, t, 1.4, 6.3);
      flick(p, t, 4.4, "R");
    },
  },
  // The one thing it takes no time over is this: all the way down, all the way out, and one more yawn than it needed.
  stretch: {
    seconds: 6,
    held: 1.7,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        { y: 8, pitch: -12, sx: 1.05, sy: 0.93, ...lids(1), grin: 0.9, ...ears(40, 34) },
        "io",
      ],
      [
        1.35,
        0.5,
        {
          y: -4,
          pitch: 13,
          sx: 0.96,
          sy: 1.05,
          ...lids(1),
          mouth: 1,
          tongue: 0.45,
          grin: 0.8,
          ...ears(44, 40),
          ruff: 0.4,
        },
        "io",
      ],
      [
        2.9,
        0.35,
        { ...lids(0.1), lean: 1, eyes: 1.05, pupil: 0.9, grin: 1.1, blush: 0.6, ...ears(18, 12) },
        "io",
      ],
      [3.85, 0.15, { ...lids(1), grin: 1, blush: 0.6, ...ears(26, 18) }, "io"],
      [4.7, 0.4, { grin: 1.2, blush: 0.7, pupil: 0.85 }],
    ],
    moves: (t, p) => {
      p.roll += 3 * span(t, 1.5, 2.7, 0.3) * wave(t - 1.5, 0.8);
      lick(p, t, 3.3);
      const s = span(t, 3.9, 4.65, 0.15);
      p.roll += 8 * s * wave(t - 3.9, 5);
      p.ruff += 0.5 * s;
    },
  },
  // Its pupils go first. Down, a wiggle, and it has it.
  idea: {
    seconds: 5.4,
    held: 2.75,
    blinks: [4.5],
    keys: [
      [0.2, 0.16, { pupil: 1, eyes: 1.18, ...ears(4, -8), y: -3, grin: 0.3 }, "out"],
      [
        0.8,
        0.35,
        { y: 9, pitch: -7, sy: 0.95, sx: 1.03, pupil: 1, eyes: 1.12, ...ears(26, 4), grin: 0.4 },
        "io",
      ],
      [
        2.05,
        0.22,
        {
          y: -14,
          pitch: 6,
          sy: 1.04,
          sx: 0.98,
          pupil: 1,
          eyes: 1.18,
          mouth: 0.55,
          grin: 1.5,
          blush: 0.9,
          ...ears(8, 0),
          ruff: 0.5,
        },
      ],
      [3.6, 0.4, { smile: 1, grin: 1.4, blush: 0.9 }],
    ],
    moves: (t, p) => {
      wiggle(p, t, 1.05, 2.05, 1.1);
      p.y += hop(t, 2.9, 0.34, 6);
    },
  },
  // It has the mad quarter of an hour: here, there, over that, and back.
  joy: {
    seconds: 5.6,
    held: 0.95,
    blinks: [4.9],
    keys: [
      [
        0.2,
        0.22,
        {
          pupil: 1,
          eyes: 1.14,
          blush: 1,
          grin: 1.5,
          mouth: 0.6,
          ruff: 0.6,
          y: -3,
          ...ears(28, 26),
        },
      ],
      [3.7, 0.4, { smile: 1, grin: 1.5, blush: 1, ruff: 0.2, y: -2 }],
      [4.8, 0.4, { grin: 1.2, blush: 0.8 }],
    ],
    moves: (t, p) => {
      for (const [a, to] of [
        [0.4, -1],
        [1.15, 1],
        [1.9, -1],
        [2.65, 1],
      ] as const) {
        const v = span(t, a, a + 0.72, 0.24);
        p.x += to * 10 * v;
        p.yaw += to * 26 * span(t, a, a + 0.46, 0.18);
        p.roll += to * 8 * v;
        p.y += hop(t, a, 0.44, 13) + 4 * span(t, a + 0.42, a + 0.74, 0.12);
      }
    },
  },
  // It washes, as if nothing had happened. One eye opens to see whether you saw.
  proud: {
    seconds: 6.4,
    held: 3.95,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        {
          y: -9,
          pitch: 8,
          ...lids(1),
          grin: 1.2,
          blush: 0.8,
          ruff: 0.45,
          size: 1.04,
          ...ears(12, 0),
        },
      ],
      [
        3.2,
        0.3,
        {
          y: -8,
          pitch: 5,
          lidL: 1,
          lidR: 0.06,
          lookX: 0.4,
          grin: 1.4,
          blush: 0.9,
          ruff: 0.4,
          size: 1.04,
          pupil: 0.9,
          ...ears(12, 0),
        },
        "io",
      ],
      [4.6, 0.4, { y: -5, smile: 1, grin: 1.5, blush: 1, ruff: 0.3 }],
      [5.7, 0.4, { grin: 1.2, blush: 0.6 }],
    ],
    moves: (t, p) => {
      lick(p, t, 1.25);
      lick(p, t, 1.8);
      lick(p, t, 2.35);
    },
  },
  // It missed the shelf. It did not miss the shelf. Down again, and a longer wiggle.
  again: {
    seconds: 6.2,
    held: 4.35,
    blinks: [],
    keys: [
      [
        0.2,
        0.3,
        {
          y: 9,
          pitch: -7,
          sy: 0.95,
          ...ears(48, 40),
          pupil: 1,
          eyes: 1.1,
          grin: -0.4,
          well: 0.35,
          lean: 2.2,
        },
        "out",
      ],
      [
        1.3,
        0.5,
        {
          yaw: -18,
          y: 0,
          ...lids(0.1),
          lean: 1,
          lookX: -0.8,
          lookY: 0.7,
          grin: 0.5,
          blush: 0.6,
          ...ears(20, 14),
          pupil: 0.75,
        },
        "io",
      ],
      [2.7, 0.5, { y: 7, pitch: -6, pupil: 1, eyes: 1.1, grin: 0.8, ...ears(10, 0) }, "io"],
      [
        4.05,
        0.24,
        {
          y: -9,
          pitch: 5,
          pupil: 1,
          eyes: 1.12,
          grin: 1.5,
          mouth: 0.35,
          blush: 0.9,
          ruff: 0.4,
          ...ears(8, 0),
        },
      ],
      [5.3, 0.4, { grin: 1.2, blush: 0.7 }],
    ],
    moves: (t, p) => {
      lick(p, t, 1.8);
      wiggle(p, t, 3, 4.05, 1.3);
    },
  },
  // It puts its cheek against you and draws it all the way along, and back with the other. It purrs so you will know.
  okay: {
    seconds: 6.8,
    held: 3.3,
    blinks: [],
    slow: [5.3],
    keys: [
      [
        0.3,
        0.7,
        { size: 1.05, y: 2, eyes: 1.06, pupil: 0.95, blush: 0.7, ...ears(16, 10), lean: 0.8 },
        "io",
      ],
      [
        1.3,
        0.5,
        {
          size: 1.08,
          x: -6,
          y: 2,
          roll: 13,
          yaw: -14,
          ...lids(1),
          grin: 1.2,
          blush: 1,
          ...ears(26, 22),
        },
        "io",
      ],
      [
        2.5,
        0.8,
        {
          size: 1.08,
          x: 6,
          y: 2,
          roll: -13,
          yaw: 14,
          ...lids(1),
          grin: 1.2,
          blush: 1,
          ...ears(26, 22),
        },
        "io",
      ],
      [4.4, 0.6, { size: 1.04, grin: 1.2, blush: 0.9, pupil: 0.95, eyes: 1.05 }, "io"],
    ],
    moves: (t, p) => purr(p, t, 1.4, 6),
  },
  // Twice its size, straight up, and a step to the side in the air.
  amazed: {
    seconds: 5.8,
    held: 0.75,
    blinks: [2.3, 2.55],
    keys: [
      [
        0.15,
        0.18,
        {
          pupil: 1,
          eyes: 1.28,
          y: -8,
          ruff: 1.2,
          grin: 0.1,
          mouth: 0.6,
          ...ears(4, -8),
          size: 1.03,
        },
        "out",
      ],
      [
        1.7,
        0.5,
        {
          pupil: 1,
          eyes: 1.24,
          y: 2,
          ruff: 0.6,
          grin: 0.5,
          mouth: 0.25,
          size: 1.07,
          ...ears(8, 0),
          nose: 0.5,
        },
        "io",
      ],
      [3.8, 0.45, { grin: 1.5, blush: 1, mouth: 0.2, pupil: 1, eyes: 1.12, ruff: 0.3 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.2, 0.42, 7);
      p.x += 7 * span(t, 0.3, 1.6, 0.25);
      p.ruff += 0.1 * span(t, 0.4, 1.6, 0.15) * wave(t, 8);
    },
  },
  // It sits by the bowl. It opens its mouth, and nothing comes out, which is worse.
  hopeful: {
    seconds: 6.4,
    held: 2.25,
    blinks: [],
    slow: [3.2],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 6,
          size: 0.97,
          pitch: -8,
          lookY: 1,
          pupil: 1,
          eyes: 1.22,
          grin: 0.4,
          ...ears(12, 0),
          blush: 0.8,
          lean: 1.4,
        },
        "io",
      ],
      [
        4.2,
        0.5,
        { y: -2, lookY: 0.6, pupil: 1, eyes: 1.2, grin: 1.4, blush: 1, roll: -8, ...ears(8, 0) },
        "io",
      ],
    ],
    moves: (t, p) => {
      p.mouth += 0.42 * span(t, 2, 2.6, 0.2);
      p.pitch += 5 * span(t, 2, 2.6, 0.2);
    },
  },
  // Not okay, and it is sorry for it: its ears sink to the sides, it comes and sits close, and blinks for you, slowly.
  stern: {
    seconds: 6.4,
    held: 1.35,
    blinks: [],
    slow: [2.5],
    keys: [
      [
        0.3,
        0.8,
        {
          y: 4,
          pitch: -6,
          ...ears(46, 34),
          ...lids(0.1),
          lean: 3,
          pupil: 1,
          eyes: 1.18,
          well: 1,
          grin: -0.5,
          lookY: 0.5,
        },
        "io",
      ],
      [
        4.3,
        0.7,
        {
          size: 1.05,
          roll: 6,
          ...ears(24, 14),
          pupil: 1,
          eyes: 1.1,
          well: 0.6,
          grin: 0.6,
          blush: 0.75,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      p.roll += 3 * span(t, 1.5, 4.2, 0.5) * wave(t - 1.5, 0.35);
    },
  },
  // One ear says it was over here. The other says over there. The lynx asks you.
  confused: {
    seconds: 6.2,
    held: 1.2,
    blinks: [2.3],
    keys: [
      [
        0.3,
        0.45,
        {
          roll: -14,
          turnR: 78,
          earR: 30,
          earL: 8,
          turnL: 0,
          lookX: -0.4,
          lookY: 0.5,
          pupil: 0.9,
          eyes: 1.1,
          grin: 0.1,
          lean: 1.4,
          lidR: 0.14,
        },
      ],
      [
        2.6,
        0.45,
        {
          roll: 14,
          turnL: 78,
          earL: 30,
          earR: 8,
          turnR: 0,
          lookX: 0.4,
          lookY: 0.5,
          pupil: 0.9,
          eyes: 1.1,
          grin: 0.1,
          lean: 1.4,
          lidL: 0.14,
        },
        "io",
      ],
      [4.9, 0.4, { grin: 1.1, blush: 0.9, pupil: 0.9 }],
    ],
    moves: (t, p) => {
      p.turnR -= 60 * span(t, 1.2, 1.9, 0.2);
      p.turnL -= 60 * span(t, 3.6, 4.3, 0.2);
    },
  },
  // Round once, down, and one ear stays awake.
  sleepy: {
    seconds: 8.4,
    held: 6.1,
    blinks: [],
    keys: [
      [0.3, 0.9, { ...lids(0.6), y: 3, pitch: -3, pupil: 0.5, ...ears(26, 18), grin: 0.7 }, "io"],
      [
        1.6,
        0.45,
        { ...lids(1), pitch: 11, y: -2, mouth: 0.95, tongue: 0.4, grin: 0.7, ...ears(40, 34) },
        "io",
      ],
      [3, 0.5, { ...lids(0.75), yaw: 13, y: 3, ...ears(26, 18), grin: 0.7 }, "io"],
      [
        4.1,
        0.9,
        {
          ...lids(1),
          y: 6,
          pitch: -11,
          roll: 9,
          x: 1,
          size: 0.96,
          ...ears(36, 26),
          grin: 1,
          blush: 0.7,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(5, 5.5, t) * (1 - ramp(7.9, 8.4, t)),
        b = Math.sin((t - 5) * 2);
      p.y -= 1.6 * k * b;
      p.ruff += 0.15 * k * Math.max(0, b);
      flick(p, t, 6.6, "L");
      flick(p, t, 6.95, "L");
    },
  },
};

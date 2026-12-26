// The deer's feelings, on the same sixteen moments as Karman's, each in a deer's own way: it bows, it listens with one ear at a
// time, it licks its nose, it chews on a thought, it stamps and snorts, and it freezes when it cannot believe its eyes.
import type { DeerPose as Pose } from "./deer";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";

/** One ear flicks, as if at a fly. */
const flick = (p: Pose, ear: "L" | "R", t: number, a: number, times = 2) => {
  const k =
    span(t, a, a + times * 0.17, 0.05) * (0.5 - 0.5 * Math.cos(((t - a) * Math.PI * 2) / 0.17));
  p[`ear${ear}`] += 22 * k;
  p[`turn${ear}`] += 34 * k;
};
/** Its tongue goes over its nose. */
const lick = (p: Pose, t: number, a: number) => {
  const k = span(t, a, a + 0.5, 0.2);
  p.tongue = Math.max(p.tongue, k);
  p.pitch += 3 * k;
};
const sniff = (p: Pose, t: number, a: number, b: number, hz = 2.6, k = 1) => {
  const v = k * span(t, a, b, 0.25) * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
  p.nose += v * 0.7;
  p.puff += v * 0.8;
};

export const DEER_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: a bow, antlers and all, and up it comes smiling.
  glad: {
    seconds: 5,
    held: 1.75,
    blinks: [4.2],
    keys: [
      [0.2, 0.5, { pitch: -20, y: 7, earL: 22, earR: 22, lidL: 0.9, lidR: 0.9, grin: 0.8 }, "io"],
      [
        0.95,
        0.4,
        { pitch: 7, y: -4, earL: -20, earR: -20, smile: 1, blush: 1, grin: 1.2, mouth: 0.3 },
      ],
      [2.6, 0.4, { roll: 5, earL: -8, earR: -8, grin: 0.9, blush: 0.85 }],
    ],
    moves: (t, p) => {
      flick(p, "L", t, 1.5);
      flick(p, "R", t, 1.9);
      flick(p, "R", t, 3.5, 1);
    },
  },
  // The nose comes first. One ear goes ahead with it; the other keeps watch behind.
  curious: {
    seconds: 6,
    held: 1.7,
    blinks: [3],
    keys: [
      [
        0.3,
        0.5,
        {
          size: 1.1,
          y: 4,
          pitch: -6,
          roll: 7,
          earL: -14,
          turnR: 74,
          earR: 4,
          lookX: -0.4,
          eyes: 1.06,
          grin: 0.3,
        },
        "io",
      ],
      [
        3.2,
        0.5,
        {
          size: 1.14,
          y: 3,
          pitch: -7,
          roll: -7,
          earR: -14,
          turnL: 74,
          earL: 4,
          lookX: 0.4,
          eyes: 1.1,
          grin: 0.5,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.9, 2.8);
      sniff(p, t, 3.7, 5.3, 3.4, 1.2);
      lick(p, t, 5.25);
    },
  },
  // It chews it over, quite literally, gazing at nothing; then swallows, and knows a little more.
  thinking: {
    seconds: 6.6,
    held: 2.05,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.6,
        { yaw: -15, pitch: 6, lookX: -0.7, lookY: 0.8, earR: 14, turnL: 30, grin: 0.1, roll: -3 },
        "io",
      ],
      [
        3.6,
        0.6,
        { yaw: 13, pitch: 8, lookX: 0.6, lookY: 0.9, earL: 14, turnR: 30, grin: 0.1, roll: 3 },
        "io",
      ],
      [5.6, 0.4, { earL: -12, earR: -12, grin: 0.8 }],
    ],
    moves: (t, p) => {
      const k = Math.max(span(t, 0.9, 3.4, 0.3), span(t, 4, 5.4, 0.3)),
        a = t * Math.PI * 2 * 1.05;
      p.chew += k * Math.sin(a);
      p.mouth += 0.1 * k * (0.5 + 0.5 * Math.cos(a));
      p.nose += 0.25 * k * (0.5 + 0.5 * Math.cos(a));
      flick(p, "R", t, 2.5, 1);
    },
  },
  // Head down, both ears on the same point, and nothing else in the world.
  focused: {
    seconds: 5.4,
    held: 2,
    blinks: [4.6],
    keys: [
      [0.3, 0.24, { earL: -30, earR: -30, y: -3, eyes: 1.05, grin: 0.1 }],
      [
        1.2,
        0.45,
        {
          earL: -30,
          earR: -30,
          size: 1.08,
          y: 3,
          pitch: -11,
          lidL: 0.24,
          lidR: 0.24,
          lean: -0.7,
          low: 0.14,
          lookY: 0.5,
          grin: 0.2,
        },
        "io",
      ],
      [4, 0.4, { grin: 0.8, earL: -8, earR: -8 }],
    ],
    moves: (t, p) => {
      p.turnR += 40 * span(t, 2.6, 3.2, 0.14);
      p.puff += 0.6 * span(t, 1.8, 2.6, 0.3);
    },
  },
  // Lashes down. Its ears sweep back one after the other, slow as a tail.
  calm: {
    seconds: 7.8,
    held: 2.4,
    blinks: [],
    slow: [6.5],
    keys: [
      [0.3, 1.2, { lidL: 1, lidR: 1, earL: 16, earR: 16, y: 2, grin: 0.8, pitch: -3 }, "io"],
      [5.8, 0.9, { grin: 0.7, earL: 5, earR: 5 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.5, 5.8, 0.6),
        b = Math.sin((t - 1.5) * 1.65);
      p.y -= 1.5 * k * b;
      p.puff += 0.4 * k * (0.5 + 0.5 * b);
      p.turnL += 52 * k * (0.5 + 0.5 * Math.sin(t * 1.9));
      p.turnR += 52 * k * (0.5 - 0.5 * Math.sin(t * 1.9));
      p.roll += 1.6 * k * Math.sin(t * 0.95);
    },
  },
  // The neck goes long, the antlers go back, and then everything gets a good shake.
  stretch: {
    seconds: 5.6,
    held: 1.4,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          pitch: 19,
          y: -7,
          sy: 1.08,
          sx: 0.96,
          lidL: 1,
          lidR: 1,
          earL: 26,
          earR: 26,
          grin: 0.3,
          mouth: 0.55,
          nose: 0.5,
        },
        "io",
      ],
      [1.9, 0.35, { pitch: -9, y: 4, lidL: 1, lidR: 1, grin: 0.5 }, "io"],
      [3.4, 0.35, { grin: 0.9, earL: -10, earR: -10 }],
    ],
    moves: (t, p) => {
      const k = span(t, 2.2, 3.3, 0.18);
      p.roll += 12 * k * wave(t, 4.6);
      p.earL += 26 * k * wave(t - 0.06, 4.6);
      p.earR -= 26 * k * wave(t - 0.06, 4.6);
      lick(p, t, 4.2);
    },
  },
  // Up go the ears. It licks its nose, as one does before saying something clever.
  idea: {
    seconds: 5,
    held: 0.98,
    blinks: [4.1],
    keys: [
      [0.2, 0.3, { lookY: 0.5, earL: 20, earR: 6, pitch: -4, lidL: 0.3, lidR: 0.3 }, "io"],
      [
        0.66,
        0.2,
        { earL: -36, earR: -36, eyes: 1.17, y: -8, pitch: 8, lookY: 0.8, mouth: 0.5, grin: 0.9 },
      ],
      [1.7, 0.3, { earL: -18, earR: -18, eyes: 1.06, grin: 0.8, lookY: 0.2 }],
      [2.5, 0.3, { smile: 1, blush: 1, grin: 1.3, mouth: 0.3, earL: -12, earR: -12 }],
      [3.8, 0.4, { grin: 0.9, blush: 0.8 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.72, 0.4, 8) + hop(t, 2.6, 0.28, 5) + hop(t, 2.95, 0.26, 3);
      lick(p, t, 1.85);
    },
  },
  // It bounces the way deer do, straight up on all four legs, looking left, right and left again.
  joy: {
    seconds: 5.2,
    held: 0.98,
    blinks: [4.5],
    keys: [
      [0.2, 0.25, { grin: 1, blush: 0.9 }],
      [0.5, 0.2, { smile: 1, blush: 1, grin: 1.4, mouth: 0.6 }],
      [3.2, 0.4, { grin: 1.1, blush: 0.95 }],
    ],
    moves: (t, p) => {
      [
        [0.72, 1],
        [1.32, -1],
        [1.92, 1],
        [2.52, -1],
      ].forEach(([a, way]) => {
        const u = (t - a) / 0.5,
          land = span(t, a + 0.46, a + 0.64, 0.07);
        p.y += hop(t, a, 0.5, 25);
        if (u > 0 && u < 1) {
          const k = Math.sin(u * Math.PI);
          p.roll += way * 11 * k;
          p.yaw += way * 15 * k;
          p.earL -= 34 * k;
          p.earR -= 34 * k;
        }
        p.sy -= 0.1 * land;
        p.sx += 0.07 * land;
        p.earL += 20 * land;
        p.earR += 20 * land;
      });
      lick(p, t, 3.9);
    },
  },
  // The crown is held high, and turned slowly to one side and the other so that all of it is seen.
  proud: {
    seconds: 6,
    held: 1.7,
    blinks: [],
    keys: [
      [
        0.3,
        0.55,
        { pitch: 13, y: -5, lidL: 0.5, lidR: 0.5, grin: 1, earL: 8, earR: 8, blush: 0.8, yaw: -20 },
      ],
      [
        2.2,
        1,
        { pitch: 13, y: -5, lidL: 0.5, lidR: 0.5, grin: 1, earL: 8, earR: 8, blush: 0.8, yaw: 20 },
        "io",
      ],
      [4, 0.6, { pitch: 10, y: -3, smile: 1, grin: 1.2, blush: 1 }, "io"],
      [5.2, 0.5, { grin: 0.9, blush: 0.75 }],
    ],
    moves: (t, p) => {
      p.puff += 0.9 * span(t, 0.7, 1.7, 0.4) + 0.9 * span(t, 3, 3.9, 0.35);
    },
  },
  // It lowers its antlers, scrapes the ground twice, and comes at it again.
  again: {
    seconds: 5.4,
    held: 2.5,
    blinks: [],
    keys: [
      [
        0.25,
        0.5,
        {
          y: 4,
          pitch: -6,
          earL: 26,
          earR: 26,
          grin: -0.5,
          lidL: 0.15,
          lidR: 0.15,
          lean: 3.2,
          eyes: 1.05,
          well: 0.5,
        },
        "io",
      ],
      [
        1.3,
        0.35,
        {
          pitch: -17,
          y: 5,
          earL: 12,
          earR: 12,
          turnL: 40,
          turnR: 40,
          lidL: 0.16,
          lidR: 0.16,
          lean: -1,
          lookY: 0.9,
          grin: 0.6,
        },
      ],
      [
        3.1,
        0.24,
        { size: 1.12, y: -3, pitch: 2, earL: -22, earR: -22, grin: 1.2, lean: -0.6, blush: 0.8 },
      ],
      [4.4, 0.4, { grin: 0.9, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const k = span(t, 1.7, 2.95, 0.15);
      p.x += 4 * k * wave(t - 1.7, 1.6);
      p.roll += 5 * k * wave(t - 1.7, 1.6);
      p.puff += 1.2 * span(t, 2.1, 2.9, 0.2);
      p.y += hop(t, 3.1, 0.36, 12);
    },
  },
  // It lays its head down beside you, and shuts its eyes for a moment to show there is nothing to fear.
  okay: {
    seconds: 6.4,
    held: 1.7,
    blinks: [],
    slow: [2.1, 4.1],
    keys: [
      [
        0.3,
        0.8,
        {
          roll: 15,
          x: 4,
          y: 4,
          pitch: -4,
          earL: 4,
          earR: 24,
          grin: 0.8,
          lookX: 0.2,
          eyes: 1.05,
          blush: 0.8,
          lidL: 0.12,
          lidR: 0.12,
        },
        "io",
      ],
      [5.2, 0.6, { roll: 5, grin: 0.9, blush: 0.75, earL: 0, earR: 6 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 3.2, 5, 0.3) * (0.5 - 0.5 * Math.cos((t - 3.2) * Math.PI * 2 * 0.9));
      p.x += 4 * k;
      p.roll += 3 * k;
      p.pitch += 4 * k;
    },
  },
  // Headlights. Not a hair moves; then its jaw does.
  amazed: {
    seconds: 5.8,
    held: 2.12,
    blinks: [2.55, 2.8],
    keys: [
      [0.15, 0.14, { earL: -30, earR: -30, eyes: 1.3, y: -5, grin: 0, puff: 1 }, "out"],
      [1.75, 0.35, { earL: -14, earR: -14, eyes: 1.26, mouth: 0.85, y: -3, grin: 0 }],
      [
        3.1,
        0.35,
        { size: 1.1, y: 2, pitch: -5, eyes: 1.2, mouth: 0.3, grin: 1, earL: -26, earR: -26 },
      ],
      [4.4, 0.4, { grin: 1.2, blush: 1, mouth: 0.15 }],
    ],
    moves: (t, p) => {
      flick(p, "L", t, 2.2, 1);
      sniff(p, t, 3.3, 4.4, 3.4);
    },
  },
  // Up through its lashes, ears low, one small step closer.
  hopeful: {
    seconds: 6.2,
    held: 2,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.7,
        { size: 0.95, y: 6, pitch: -14, earL: 34, earR: 34, lookY: 1, eyes: 1.2, grin: 0.2 },
        "io",
      ],
      [
        2,
        0.4,
        {
          size: 0.98,
          y: 5,
          pitch: -14,
          roll: -8,
          earL: 8,
          earR: 36,
          lookY: 1,
          eyes: 1.24,
          grin: 0.6,
          blush: 0.9,
        },
        "io",
      ],
      [
        4.3,
        0.5,
        { y: 1, pitch: -7, earL: -10, earR: -10, lookY: 0.8, eyes: 1.18, grin: 1, blush: 1 },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 1, 1.9, 2.4, 0.6);
      flick(p, "R", t, 3.4, 1);
    },
  },
  // Not okay, and it is sorry for it: ears low, its great head goes slowly from side to side, and its nose drops.
  stern: {
    seconds: 6,
    held: 1.3,
    blinks: [5],
    slow: [3.1],
    keys: [
      [
        0.3,
        0.8,
        {
          earL: 38,
          earR: 38,
          turnL: 20,
          turnR: 20,
          lidL: 0.14,
          lidR: 0.14,
          lean: 3.4,
          eyes: 1.1,
          well: 1,
          grin: -0.6,
          pitch: -7,
          y: 3,
          lookY: 0.4,
        },
        "io",
      ],
      [
        4.4,
        0.6,
        { earL: 10, earR: 2, eyes: 1.06, well: 0.6, grin: 0.4, roll: -5, blush: 0.7 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.45, 3.1, 0.35);
      p.yaw += 12 * k * wave(t - 1.45, 0.95);
      p.roll += 2.5 * k * wave(t - 1.45, 0.95);
      p.pitch -= 5 * span(t, 3.1, 4.3, 0.4);
    },
  },
  // It looks up at its own antlers, then at you, one ear up and one ear down, and then the other way about.
  confused: {
    seconds: 6.2,
    held: 2.5,
    blinks: [3.4],
    keys: [
      [0.3, 0.45, { lookY: 1, pitch: 9, roll: -5, earL: 10, earR: 10, grin: -0.2, eyes: 1.08 }],
      [1.8, 0.45, { roll: 15, earL: -34, earR: 38, turnR: 40, grin: -0.5, lookX: 0.4, lidR: 0.25 }],
      [
        3.6,
        0.45,
        { roll: -15, earR: -34, earL: 38, turnL: 40, grin: -0.5, lookX: -0.4, lidL: 0.25 },
      ],
      [5, 0.4, { grin: 0.8, blush: 0.9 }],
    ],
    moves: (t, p) => {
      p.lookX += 0.7 * span(t, 0.7, 1.7, 0.2) * wave(t - 0.7, 1);
      p.chew += 0.5 * span(t, 2.2, 3.4, 0.2) * wave(t, 1.6);
    },
  },
  // Its head sinks under the weight of it all, comes up with a start, and sinks again.
  sleepy: {
    seconds: 8,
    held: 4.6,
    blinks: [],
    keys: [
      [0.3, 1.1, { lidL: 0.6, lidR: 0.6, earL: 20, earR: 20, y: 3, pitch: -6, grin: 0.2 }, "io"],
      [1.6, 0.6, { lidL: 1, lidR: 1, earL: 32, earR: 32, y: 7, pitch: -15, grin: 0.2 }, "io"],
      [
        2.5,
        0.22,
        { lidL: 0.35, lidR: 0.35, earL: -12, earR: -4, y: 0, pitch: 3, grin: 0.1, eyes: 1.04 },
      ],
      [
        3.2,
        1,
        {
          lidL: 1,
          lidR: 1,
          earL: 30,
          earR: 46,
          roll: 19,
          x: 4,
          y: 7,
          pitch: -12,
          grin: 0.7,
          blush: 0.75,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(4.2, 4.8, t) * (1 - ramp(7.4, 8, t)),
        b = Math.sin((t - 4.2) * 1.8);
      p.puff += 0.6 * k * (0.5 + 0.5 * b);
      p.y -= 1.2 * k * b;
      p.chew += 0.35 * span(t, 5.6, 6.6, 0.2) * wave(t, 1.5);
    },
  },
};

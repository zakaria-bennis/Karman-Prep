// The hedgehog's feelings, on the same sixteen moments as Karman's, each in a hedgehog's own way: it peeps out of a ball, its
// snout goes first everywhere, its quills say what its face is too shy to, and with friends they lie quite flat.
import type { HedgehogPose as Pose } from "./hedgehog";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";

const both = (v: number) => ({ quillL: v, quillR: v });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** The snout goes up and down, quick and small, and air goes in. */
const sniff = (p: Pose, t: number, a: number, b: number, hz = 3, k = 1) => {
  const v = k * span(t, a, b, 0.2) * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
  p.snout += v * 0.5;
  p.puff += v * 0.7;
};
/** A ripple runs through its quills from one side to the other. */
const run = (p: Pose, t: number, a: number, takes: number, way = 1, k = 0.9) => {
  const u = (t - a) / takes;
  if (u > 0 && u < 1) {
    p.at = way * (u * 2.8 - 1.4);
    p.ripple = Math.max(p.ripple, k);
  }
};
/** All of it shivers, quills first. */
const shake = (p: Pose, t: number, a: number, b: number, hz = 5, k = 1) => {
  const v = k * span(t, a, b, 0.14);
  p.roll += 9 * v * wave(t, hz);
  p.quillL += 0.7 * v * (0.5 + 0.5 * wave(t, hz));
  p.quillR += 0.7 * v * (0.5 - 0.5 * wave(t, hz));
};

export const HEDGEHOG_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: a ball at first. The nose comes out, then two eyes, and then all of a smile.
  glad: {
    seconds: 5.2,
    held: 2.5,
    blinks: [1.75, 4.4],
    keys: [
      [0.15, 0.4, { hood: 1, y: 5, size: 0.96, ...both(0.4), ...lids(1) }, "io"],
      [1.15, 0.45, { hood: 0.36, y: 3, ...both(0.1), eyes: 1.08, grin: 0.4 }, "io"],
      [
        2,
        0.4,
        { hood: 0, y: -5, pitch: 5, smile: 1, blush: 1, grin: 1.4, mouth: 0.35, ...both(0.35) },
      ],
      [3.4, 0.4, { roll: 5, grin: 1, blush: 0.85 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.6, 1.3, 3.4);
      run(p, t, 2.2, 0.8);
    },
  },
  // Snout first: to one side, to the other, and then right up close.
  curious: {
    seconds: 6,
    held: 1.6,
    blinks: [2.9],
    keys: [
      [
        0.3,
        0.45,
        {
          yaw: -13,
          wag: -1,
          reach: 0.9,
          snout: 0.5,
          y: 2,
          roll: -4,
          lookX: -0.7,
          earL: -14,
          eyes: 1.05,
          ...both(-0.3),
        },
        "io",
      ],
      [
        2,
        0.45,
        {
          yaw: 14,
          wag: 1,
          reach: 0.9,
          snout: 0.9,
          y: 1,
          roll: 5,
          lookX: 0.7,
          earR: -14,
          eyes: 1.05,
          ...both(-0.3),
        },
        "io",
      ],
      [
        3.7,
        0.5,
        {
          size: 1.15,
          y: 4,
          reach: 1.1,
          snout: 0.3,
          pitch: -4,
          eyes: 1.12,
          grin: 0.9,
          ...both(0.1),
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.7, 1.9, 3.6);
      sniff(p, t, 2.4, 3.6, 3.6);
      sniff(p, t, 4.1, 5.5, 4.2, 1.2);
    },
  },
  // The tip of its snout draws slow rings while it thinks, and one patch of quills rises with the thought.
  thinking: {
    seconds: 6.4,
    held: 2.2,
    blinks: [3],
    keys: [
      [
        0.3,
        0.6,
        {
          yaw: -12,
          pitch: 7,
          roll: -5,
          lookX: -0.6,
          lookY: 0.9,
          grin: 0.1,
          quillR: 0.55,
          quillL: -0.35,
          earR: -10,
        },
        "io",
      ],
      [
        3.5,
        0.6,
        {
          yaw: 12,
          pitch: 8,
          roll: 5,
          lookX: 0.6,
          lookY: 0.9,
          grin: 0.1,
          quillL: 0.55,
          quillR: -0.35,
          earL: -10,
        },
        "io",
      ],
      [5.5, 0.4, { grin: 0.8 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.8, 5.4, 0.4),
        a = t * Math.PI * 2 * 0.62;
      p.wag += 0.75 * k * Math.sin(a);
      p.snout += 0.5 * k * Math.cos(a);
    },
  },
  // Every quill combed flat, the hood down to its brow, the snout like an arrow.
  focused: {
    seconds: 5.4,
    held: 2,
    blinks: [4.6],
    keys: [
      [0.3, 0.3, { ...both(0.7), eyes: 1.06, y: -3 }],
      [
        1.1,
        0.4,
        {
          ...both(-1),
          hood: 0.13,
          size: 1.07,
          y: 3,
          pitch: -9,
          reach: 0.7,
          ...lids(0.2),
          lean: -0.8,
          low: 0.16,
          lookY: 0.4,
          grin: 0.2,
        },
        "io",
      ],
      [4.1, 0.4, { grin: 0.9, ...both(0.2) }],
    ],
    moves: (t, p) => {
      sniff(p, t, 1.9, 2.5, 3, 0.5);
      sniff(p, t, 3, 3.6, 3, 0.5);
    },
  },
  // Eyes shut. Its quills rise and lie down again like grass in a slow wind.
  calm: {
    seconds: 7.8,
    held: 2.6,
    blinks: [],
    slow: [6.6],
    keys: [
      [
        0.3,
        1.1,
        { ...lids(1), y: 2, grin: 0.9, pitch: -2, ...both(-0.4), earL: 10, earR: 10 },
        "io",
      ],
      [5.9, 0.9, { grin: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.3, 5.9, 0.6),
        b = Math.sin((t - 1.3) * 1.6);
      p.y -= 1.4 * k * b;
      p.puff += 0.6 * k * (0.5 + 0.5 * b);
      p.ripple = 0.7 * k;
      if (k) p.at = 1.2 * Math.sin(t * 0.95 + 0.6);
      p.roll += 1.8 * k * Math.sin(t * 0.8);
    },
  },
  // A yawn from the tip of the snout to the last quill, and a good shake to settle them.
  stretch: {
    seconds: 5.6,
    held: 1.5,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          pitch: 15,
          y: -5,
          sy: 1.06,
          sx: 0.98,
          snout: 1,
          ...lids(1),
          mouth: 1,
          grin: 0.4,
          ...both(0.95),
          earL: 26,
          earR: 26,
        },
        "io",
      ],
      [2, 0.35, { pitch: -5, y: 4, ...lids(1), grin: 0.5, ...both(-0.5) }, "io"],
      [3.5, 0.35, { grin: 0.9, blush: 0.7 }],
    ],
    moves: (t, p) => {
      shake(p, t, 2.3, 3.4);
      p.quillL += 0.12 * span(t, 1, 2, 0.2) * wave(t, 9);
      p.quillR += 0.12 * span(t, 1, 2, 0.2) * wave(t + 0.05, 9);
    },
  },
  // Pop: every quill stands up at once, like a hat thrown in the air.
  idea: {
    seconds: 5,
    held: 0.95,
    blinks: [4.2],
    keys: [
      [0.2, 0.3, { hood: 0.2, ...both(-0.8), y: 4, pitch: -5, ...lids(0.3) }, "io"],
      [
        0.62,
        0.18,
        { ...both(1.1), y: -8, pitch: 8, snout: 0.8, eyes: 1.2, lookY: 0.8, mouth: 0.5, grin: 1 },
      ],
      [1.8, 0.35, { ...both(0.3), eyes: 1.06, grin: 0.9 }],
      [2.5, 0.3, { smile: 1, blush: 1, grin: 1.3, mouth: 0.3, ...both(0.1) }],
      [3.8, 0.4, { grin: 0.9, blush: 0.8 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.66, 0.4, 9) + hop(t, 2.6, 0.28, 5) + hop(t, 2.95, 0.26, 3);
      run(p, t, 2.6, 0.7, -1);
    },
  },
  // It tucks itself up, rocks in its ball for joy, and bursts out with every quill on end.
  joy: {
    seconds: 5.6,
    held: 2.35,
    blinks: [4.9],
    keys: [
      [0.15, 0.3, { hood: 1, y: 5, ...both(0.2), smile: 1 }, "io"],
      [
        1.75,
        0.22,
        { hood: 0, y: -6, smile: 1, blush: 1, grin: 1.6, mouth: 0.7, ...both(1), pitch: 6 },
      ],
      [3.8, 0.4, { grin: 1.2, blush: 0.95, ...both(0.2) }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.45, 1.75, 0.2);
      p.roll += 34 * k * wave(t - 0.45, 1.55);
      p.x += 11 * k * wave(t - 0.45, 1.55);
      [
        [1.8, 1],
        [2.45, -1],
        [3.05, 1],
      ].forEach(([a, way]) => {
        const u = (t - a) / 0.5,
          land = span(t, a + 0.46, a + 0.62, 0.06);
        p.y += hop(t, a, 0.5, 19);
        if (u > 0 && u < 1) p.roll += way * 10 * Math.sin(u * Math.PI);
        p.sy -= 0.09 * land;
        p.sx += 0.06 * land;
      });
      run(p, t, 3.7, 0.8);
    },
  },
  // Its quills combed up into a crest, its snout in the air, and a ripple for those at the back.
  proud: {
    seconds: 6,
    held: 1.9,
    blinks: [],
    keys: [
      [
        0.3,
        0.55,
        {
          pitch: 11,
          y: -5,
          snout: 0.7,
          ...lids(0.48),
          grin: 1.1,
          blush: 0.85,
          yaw: -15,
          ...both(0.75),
        },
      ],
      [
        2.4,
        0.9,
        {
          pitch: 11,
          y: -5,
          snout: 0.7,
          ...lids(0.48),
          grin: 1.1,
          blush: 0.85,
          yaw: 15,
          ...both(0.75),
        },
        "io",
      ],
      [4.1, 0.6, { pitch: 6, y: -3, smile: 1, grin: 1.3, blush: 1, ...both(0.4) }, "io"],
      [5.3, 0.5, { grin: 0.9 }],
    ],
    moves: (t, p) => {
      p.puff += 0.8 * span(t, 0.6, 1.6, 0.4) + 0.8 * span(t, 3.2, 4, 0.3);
      run(p, t, 1.2, 0.9, 1, 0.5);
      run(p, t, 4.3, 0.9, -1, 0.7);
    },
  },
  // A sigh that lays its quills down; then it shakes itself out, sets its snout, and trots at it again.
  again: {
    seconds: 5.4,
    held: 2.75,
    blinks: [],
    keys: [
      [
        0.25,
        0.5,
        {
          y: 5,
          pitch: -7,
          ...both(-0.9),
          grin: -0.4,
          ...lids(0.15),
          lean: 3,
          eyes: 1.06,
          well: 0.5,
          earL: 20,
          earR: 20,
        },
        "io",
      ],
      [
        2.3,
        0.26,
        {
          hood: 0.16,
          size: 1.1,
          y: 1,
          pitch: -4,
          reach: 0.8,
          ...both(0.55),
          ...lids(0.15),
          lean: -1,
          grin: 1,
          blush: 0.8,
        },
      ],
      [4.4, 0.4, { grin: 0.9, blush: 0.7 }],
    ],
    moves: (t, p) => {
      p.puff += 1.4 * span(t, 0.6, 1.3, 0.25);
      shake(p, t, 1.4, 2.25, 5.4);
      for (const a of [2.95, 3.3, 3.65, 4]) {
        p.y += hop(t, a, 0.3, 6);
        p.roll += 4 * span(t, a, a + 0.3, 0.12) * ((((a * 100) % 70) | 0) > 30 ? 1 : -1);
      }
    },
  },
  // Every quill lies soft and flat, which it does for no one else, and it leans in to touch noses.
  okay: {
    seconds: 6.4,
    held: 2,
    blinks: [],
    slow: [4.2],
    keys: [
      [
        0.3,
        0.8,
        {
          roll: 13,
          x: 4,
          y: 4,
          ...both(-1),
          grin: 0.8,
          blush: 0.85,
          ...lids(0.12),
          eyes: 1.05,
          earL: 6,
          earR: 16,
        },
        "io",
      ],
      [
        2.4,
        0.6,
        {
          roll: 8,
          x: 1,
          y: 3,
          size: 1.13,
          reach: 1,
          snout: 0.35,
          ...both(-1),
          grin: 1,
          blush: 1,
          eyes: 1.05,
        },
        "io",
      ],
      [5.2, 0.6, { roll: 4, grin: 0.9, blush: 0.8, ...both(-0.5) }, "io"],
    ],
    moves: (t, p) => {
      p.reach += 0.6 * span(t, 3.2, 3.6, 0.16);
      p.size += 0.025 * span(t, 3.2, 3.6, 0.16);
      sniff(p, t, 1.3, 2, 2.6, 0.6);
    },
  },
  // Quills out in every direction, and there they stay while it remembers to breathe.
  amazed: {
    seconds: 5.8,
    held: 0.9,
    blinks: [2.5, 2.75],
    keys: [
      [
        0.15,
        0.13,
        {
          ...both(1.25),
          eyes: 1.34,
          y: -7,
          mouth: 0.15,
          grin: 0,
          snout: 0.4,
          earL: -16,
          earR: -16,
        },
        "out",
      ],
      [0.6, 0.35, { ...both(1.2), eyes: 1.32, y: -4, mouth: 0.85, grin: 0.1, snout: 0.8 }],
      [3, 0.4, { size: 1.1, y: 2, ...both(0.6), eyes: 1.2, mouth: 0.3, grin: 1, reach: 0.8 }],
      [4.4, 0.4, { grin: 1.3, blush: 1, mouth: 0.2, ...both(0.2) }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.7, 2.6, 0.3);
      p.quillL += 0.07 * k * wave(t, 8);
      p.quillR += 0.07 * k * wave(t + 0.06, 8);
      sniff(p, t, 3.3, 4.3, 3.8);
    },
  },
  // It looks out from under its hood, a little, and then a little more.
  hopeful: {
    seconds: 6.2,
    held: 1.75,
    blinks: [2.7],
    keys: [
      [
        0.3,
        0.6,
        {
          hood: 0.44,
          y: 6,
          size: 0.96,
          pitch: -4,
          lookY: 0.7,
          eyes: 1.18,
          grin: 0.1,
          ...both(-0.2),
          blush: 0.9,
        },
        "io",
      ],
      [
        2.9,
        0.5,
        {
          hood: 0.2,
          y: 4,
          roll: -8,
          pitch: -4,
          lookY: 1,
          eyes: 1.24,
          grin: 0.6,
          blush: 1,
          ...both(-0.5),
        },
        "io",
      ],
      [
        4.5,
        0.5,
        { hood: 0, y: 0, lookY: 0.7, eyes: 1.18, grin: 1.2, blush: 1, snout: 0.5, ...both(0.2) },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 1.1, 1.9, 2.6, 0.7);
      sniff(p, t, 3.4, 4.2, 2.6, 0.7);
    },
  },
  // Not okay, and it is sorry for it: every quill lies down, and its nose goes slowly from side to side.
  stern: {
    seconds: 6,
    held: 1.25,
    blinks: [5],
    slow: [3],
    keys: [
      [
        0.3,
        0.7,
        {
          ...both(-0.9),
          ...lids(0.14),
          lean: 3.2,
          eyes: 1.12,
          well: 1,
          grin: -0.6,
          pitch: -6,
          y: 4,
          earL: 26,
          earR: 26,
          lookY: 0.4,
        },
        "io",
      ],
      [4.3, 0.6, { ...both(-0.3), eyes: 1.06, well: 0.6, grin: 0.4, roll: 6, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 3, 0.3);
      p.yaw += 13 * k * wave(t - 1.4, 1.05);
      p.wag += 0.4 * k * wave(t - 1.3, 1.05);
      sniff(p, t, 3.3, 4.2, 2.6, 0.8);
    },
  },
  // Quills up on one side and flat on the other, then the other way about. It cannot make up its mind.
  confused: {
    seconds: 6.2,
    held: 1.3,
    blinks: [2.4],
    keys: [
      [
        0.3,
        0.45,
        {
          roll: -14,
          quillL: -0.9,
          quillR: 1.1,
          earL: 30,
          earR: -14,
          lookX: -0.4,
          lookY: 0.5,
          grin: -0.4,
          eyes: 1.08,
          lidL: 0.28,
          wag: -0.6,
        },
      ],
      [
        2.6,
        0.5,
        {
          roll: 14,
          quillL: 1.1,
          quillR: -0.9,
          earL: -14,
          earR: 30,
          lookX: 0.4,
          lookY: 0.5,
          grin: -0.4,
          eyes: 1.08,
          lidR: 0.28,
          wag: 0.6,
        },
      ],
      [4.9, 0.4, { grin: 0.8, blush: 0.95, ...both(0.1) }],
    ],
    moves: (t, p) => {
      sniff(p, t, 1.5, 2.1, 3.4, 0.7);
      shake(p, t, 4.6, 5.1, 5, 0.6);
    },
  },
  // It rolls itself up a little more each time its eyes close, until only a nose is left, breathing.
  sleepy: {
    seconds: 8,
    held: 2.35,
    blinks: [],
    keys: [
      [0.3, 1, { ...lids(0.62), y: 3, pitch: -5, grin: 0.3, ...both(-0.4), hood: 0.1 }, "io"],
      [
        1.7,
        0.6,
        { ...lids(1), y: 6, pitch: -10, roll: 9, hood: 0.24, grin: 0.5, blush: 0.8, ...both(-0.5) },
        "io",
      ],
      [2.9, 0.25, { ...lids(0.4), y: 1, hood: 0.05, ...both(0.4), grin: 0.1 }],
      [
        3.7,
        1.3,
        { ...lids(1), y: 7, hood: 1, roll: 12, size: 0.97, blush: 0.8, ...both(-0.2) },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(4.8, 5.4, t) * (1 - ramp(7.5, 8, t)),
        b = Math.sin((t - 4.8) * 1.9);
      p.puff += 1.1 * k * (0.5 + 0.5 * b);
      p.size += 0.018 * k * b;
      p.snout += 0.35 * k * b;
    },
  },
};

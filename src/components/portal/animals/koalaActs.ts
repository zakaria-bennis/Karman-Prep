// The koala's feelings, on the same sixteen moments as Karman's, each in a koala's own way: later than you expect, and all the
// way. News reaches its ears first and its face after. It climbs one hold at a time, thinks with a leaf, gives you the leaf when
// you need it more, and holds on to you as it would to a tree.
import type { Act, Feeling } from "./kinds";
import type { KoalaPose as Pose } from "./koala";
import { hop, ramp, span, wave } from "./play";

const ears = (down: number, t = 4) => ({ earL: down, earR: down, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** It chews: the jaw goes round, not up and down. */
const chewing = (p: Pose, t: number, a: number, b: number, hz = 1.5) => {
  const v = span(t, a, b, 0.2),
    w = (t - a) * hz;
  p.chew += v * wave(w, 1);
  p.mouth += 0.14 * v * Math.max(0, Math.cos(w * Math.PI * 2));
  p.y += 0.6 * v * wave(w, 1);
};
/** One hold higher: an arm goes up on one side, and the rest of it follows. */
const hold = (p: Pose, t: number, a: number, to: number, up: number) => {
  const v = span(t, a, a + 0.7, 0.3);
  p.roll += to * 8 * v;
  p.x += to * 3 * v;
  p.y -= up * ramp(a + 0.2, a + 0.65, t);
};

export const KOALA_ACTS: Record<Feeling, Act<Pose>> = {
  // Its ears know that it is you. One eye. The other eye. And then the smile gets there.
  glad: {
    seconds: 5.8,
    held: 3.6,
    blinks: [],
    keys: [
      [0.2, 0.5, { ...lids(0.5), lean: 0.8, ...ears(-10, 0), fluff: 0.4, grin: 0.8 }, "io"],
      [1, 0.35, { lidL: 0.02, lidR: 0.5, lean: 0.8, ...ears(-10, 0), fluff: 0.4, grin: 0.9 }, "io"],
      [
        1.6,
        0.35,
        { ...lids(0), eyes: 1.12, ...ears(-12, 0), fluff: 0.5, grin: 1.1, blush: 0.7 },
        "io",
      ],
      [2.4, 0.6, { smile: 1, grin: 1.6, blush: 1, mouth: 0.3, y: -3, ...ears(-14, 0), fluff: 0.6 }],
      [4.8, 0.5, { grin: 1.4, blush: 0.8 }],
    ],
    moves: (t, p) => {
      const v = span(t, 2.8, 4.8, 0.4);
      p.roll += 7 * v * wave(t - 2.8, 0.55);
    },
  },
  // It leans out from behind its tree to see. A little further. A little further than that.
  curious: {
    seconds: 6.4,
    held: 3.8,
    blinks: [4.7],
    keys: [
      [
        0.3,
        0.8,
        { x: 4, roll: 8, yaw: 9, lookX: 0.6, ...lids(0), ...ears(-6, 0), grin: 0.7 },
        "io",
      ],
      [
        1.7,
        0.8,
        {
          x: 6,
          roll: 15,
          yaw: 14,
          lookX: 0.8,
          ...lids(0),
          eyes: 1.1,
          ...ears(-10, 0),
          grin: 0.7,
          fluff: 0.3,
        },
        "io",
      ],
      [
        3.1,
        0.7,
        {
          x: 7,
          roll: 22,
          yaw: 16,
          lookX: 0.8,
          ...lids(0),
          eyes: 1.16,
          ...ears(-12, 0),
          grin: 1,
          fluff: 0.5,
        },
        "io",
      ],
      [5.2, 0.7, { grin: 1.2, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      p.nose += 1.4 * span(t, 3.7, 5, 0.2) * Math.max(0, wave(t, 2));
    },
  },
  // This wants a leaf. It chews on it, once on this side, once on that, and swallows: yes.
  thinking: {
    seconds: 7,
    held: 2.4,
    blinks: [3.4],
    keys: [
      [
        0.3,
        0.5,
        {
          leaf: 1,
          lookX: -0.6,
          lookY: 0.9,
          roll: -5,
          ...lids(0.12),
          lean: 0.8,
          grin: 0.5,
          ...ears(4, 0),
        },
        "io",
      ],
      [
        1.6,
        0.6,
        {
          leaf: 0.8,
          lookX: -0.6,
          lookY: 0.9,
          roll: -5,
          ...lids(0.12),
          lean: 0.8,
          grin: 0.5,
          ...ears(4, 0),
        },
        "io",
      ],
      [
        2.9,
        0.7,
        {
          leaf: 0.5,
          lookX: 0.6,
          lookY: 0.9,
          roll: 6,
          ...lids(0.12),
          lean: 0.8,
          grin: 0.5,
          ...ears(4, 0),
        },
        "io",
      ],
      [4.4, 0.8, { leaf: 0, lookX: 0.2, lookY: 0.6, ...lids(0.1), grin: 0.6 }, "io"],
      [5.8, 0.4, { ...lids(0), eyes: 1.1, grin: 1.4, blush: 0.7, ...ears(-10, 0) }],
    ],
    moves: (t, p) => {
      chewing(p, t, 0.8, 5.2);
      p.y += 3 * span(t, 5.25, 5.7, 0.2);
    },
  },
  // It climbs. A hold, and the next one, and the next. It does not look down.
  focused: {
    seconds: 6.6,
    held: 3.1,
    blinks: [5.8],
    keys: [
      [
        0.3,
        0.6,
        { y: 8, lookY: 0.9, pitch: 6, ...lids(0.04), lean: 0.4, grin: 0.6, ...ears(6, 6) },
        "io",
      ],
      [5.4, 0.7, { grin: 1.2, blush: 0.6 }, "io"],
    ],
    moves: (t, p) => {
      const k = 1 - ramp(5.4, 6.1, t);
      if (k > 0) {
        const q = { ...p };
        hold(q, t, 0.9, -1, 4.5);
        hold(q, t, 1.95, 1, 4.5);
        hold(q, t, 3, -1, 4.5);
        hold(q, t, 4.05, 1, 4.5);
        p.roll += (q.roll - p.roll) * k;
        p.x += (q.x - p.x) * k;
        p.y += (q.y - p.y) * k;
      }
    },
  },
  // The branch rocks, and it rocks with the branch.
  calm: {
    seconds: 8,
    held: 2.6,
    blinks: [],
    slow: [7.2],
    keys: [
      [0.3, 1.2, { ...lids(1), grin: 1.2, blush: 0.7, ...ears(4, 2), fluff: 0.2 }, "io"],
      [6.4, 1, { grin: 1.2, blush: 0.6 }, "io"],
    ],
    moves: (t, p) => {
      const v = span(t, 0.8, 6.8, 0.9),
        w = wave(t - 0.8, 0.28);
      p.roll += 7 * v * w;
      p.x += 5 * v * w;
      p.wind += v * wave(t - 0.4, 0.28);
      p.y -= 1.2 * v * wave(t, 0.3);
    },
  },
  // It reaches for the branch above, yawns on the way, and hangs there a moment to see how it feels.
  stretch: {
    seconds: 6.6,
    held: 2.2,
    blinks: [],
    keys: [
      [
        0.3,
        0.9,
        { y: -6, sy: 1.07, sx: 0.96, pitch: 8, ...lids(1), ...ears(-16, 0), fluff: 0.4, grin: 0.8 },
        "io",
      ],
      [
        1.5,
        0.6,
        {
          y: -7,
          sy: 1.08,
          sx: 0.96,
          pitch: 13,
          ...lids(1),
          mouth: 1,
          ...ears(20, 10),
          fluff: 0.5,
          grin: 0.8,
        },
        "io",
      ],
      [
        3.2,
        0.7,
        { y: 5, sy: 0.95, sx: 1.04, roll: 12, ...lids(1), ...ears(12, 8), grin: 1.1, blush: 0.6 },
        "io",
      ],
      [4.7, 0.6, { ...lids(0.05), lean: 1.6, grin: 1.4, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      p.roll += 4 * span(t, 1.8, 3.1, 0.3) * wave(t - 1.8, 0.6);
    },
  },
  // It was only having lunch. The leaf falls out.
  idea: {
    seconds: 5.6,
    held: 2.6,
    blinks: [4.7],
    keys: [
      [0.2, 0.35, { leaf: 1, ...lids(0.15), lean: 0.8, grin: 0.8 }, "io"],
      [
        1.5,
        0.2,
        { leaf: 1, ...lids(0), eyes: 1.2, ...ears(-20, 0), fluff: 0.9, grin: 0.8, y: -4 },
        "out",
      ],
      [
        2,
        0.25,
        {
          leaf: 0,
          ...lids(0),
          eyes: 1.2,
          ...ears(-20, 0),
          fluff: 0.8,
          grin: 1.6,
          mouth: 0.6,
          blush: 0.9,
          y: -6,
          pitch: 5,
        },
      ],
      [3.6, 0.4, { smile: 1, grin: 1.6, blush: 0.9, fluff: 0.3, ...ears(-8, 0) }],
    ],
    moves: (t, p) => {
      chewing(p, t, 0.5, 1.45);
      p.y += hop(t, 2.05, 0.42, 7) + hop(t, 2.7, 0.4, 5);
    },
  },
  // It is a whole dance, for a koala. The ears do the rest.
  joy: {
    seconds: 5.8,
    held: 1.5,
    blinks: [],
    keys: [
      [0.2, 0.3, { smile: 1, grin: 1.7, mouth: 0.55, blush: 1, fluff: 0.7 }],
      [4.6, 0.5, { ...lids(0), grin: 1.4, blush: 0.9, eyes: 1.06 }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.4, 4.6, 0.35),
        w = wave(t - 0.4, 0.95),
        s = Math.abs(Math.cos(Math.PI * 0.95 * 2 * (t - 0.4)));
      p.roll += 13 * v * w;
      p.x += 8 * v * w;
      p.y -= 7 * v * (1 - s);
      p.earL += -14 * v * s + 8 * v;
      p.earR += -14 * v * s + 8 * v;
    },
  },
  // Up, and up, and there is nothing above it but sky. It has a long look at how far that was.
  proud: {
    seconds: 7,
    held: 3.4,
    blinks: [],
    slow: [4.5],
    keys: [
      [0.3, 0.5, { y: 6, lookY: 0.9, ...lids(0.04), grin: 0.9 }, "io"],
      [
        2.5,
        0.7,
        {
          y: 6,
          yaw: -17,
          lookX: -0.5,
          pitch: 5,
          ...lids(0),
          grin: 1.3,
          blush: 0.7,
          ...ears(-8, 0),
          fluff: 0.5,
        },
        "io",
      ],
      [
        3.8,
        0.9,
        {
          y: 6,
          yaw: 17,
          lookX: 0.5,
          pitch: 5,
          ...lids(0),
          grin: 1.4,
          blush: 0.8,
          ...ears(-8, 0),
          fluff: 0.5,
        },
        "io",
      ],
      [5.2, 0.5, { y: 6, smile: 1, grin: 1.7, blush: 1, pitch: 5, ...ears(-14, 0), fluff: 0.6 }],
      [6.3, 0.6, { grin: 1.4, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      const k = 1 - ramp(6.2, 6.8, t);
      if (k > 0) {
        const q = { ...p };
        hold(q, t, 0.7, -1, 6);
        hold(q, t, 1.55, 1, 7);
        p.roll += (q.roll - p.roll) * k;
        p.x += (q.x - p.x) * k;
        p.y += (q.y - p.y) * k;
      }
      p.wind += 0.7 * span(t, 2.6, 6.2, 0.6) * wave(t, 0.5);
    },
  },
  // It slid down a branch. It looks at the branch. That one, then, and this time the one after it too.
  again: {
    seconds: 6.8,
    held: 4.9,
    blinks: [],
    slow: [1.2],
    keys: [
      [
        0.2,
        0.3,
        { y: 12, ...lids(0), eyes: 1.12, ...ears(24, 8), fluff: 0.5, grin: 0, lean: 2 },
        "out",
      ],
      [
        1.9,
        0.6,
        { y: 12, lookY: 1, pitch: 6, ...lids(0), ...ears(6, 0), grin: 0.6, lean: 1 },
        "io",
      ],
      [
        4.8,
        0.4,
        { y: 12, ...lids(0), eyes: 1.06, grin: 1.5, blush: 0.9, ...ears(-10, 0), fluff: 0.3 },
      ],
      [5.9, 0.6, { grin: 1.3, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      const k = 1 - ramp(5.9, 6.5, t);
      if (k > 0) {
        const q = { ...p };
        hold(q, t, 2.7, -1, 8);
        hold(q, t, 3.7, 1, 8);
        p.roll += (q.roll - p.roll) * k;
        p.x += (q.x - p.x) * k;
        p.y += (q.y - p.y) * k;
      }
    },
  },
  // It holds on to you as it does to a tree. Trees never complain, and it has all day.
  okay: {
    seconds: 7.4,
    held: 3.6,
    blinks: [],
    keys: [
      [
        0.3,
        0.8,
        { size: 1.05, y: 2, ...lids(0), eyes: 1.08, blush: 0.8, ...ears(8, 4), lean: 1.4 },
        "io",
      ],
      [
        1.4,
        0.9,
        {
          size: 1.06,
          y: 3,
          x: -2,
          roll: -12,
          ...lids(1),
          grin: 1.4,
          blush: 1,
          ...ears(10, 6),
          fluff: 0.2,
        },
        "io",
      ],
      [5.8, 0.7, { size: 1.04, ...lids(0), eyes: 1.05, grin: 1.5, blush: 0.9 }, "io"],
    ],
    moves: (t, p) => {
      const v = span(t, 2.2, 5.8, 0.6),
        b = wave(t - 2.2, 0.3);
      p.y -= 1.4 * v * b;
      p.size += 0.012 * v * b;
      p.roll += 2 * v * wave(t - 2.2, 0.28);
    },
  },
  // It has stopped chewing. The leaf has not noticed.
  amazed: {
    seconds: 6,
    held: 2.2,
    blinks: [3.5],
    keys: [
      [0.15, 0.3, { leaf: 1, ...lids(0.1), grin: 0.8 }, "io"],
      [
        1,
        0.25,
        {
          leaf: 1,
          ...lids(0),
          eyes: 1.34,
          mouth: 0.5,
          grin: 0.2,
          ...ears(-24, 0),
          fluff: 1.1,
          y: -5,
          lean: 0,
        },
        "out",
      ],
      [
        3,
        0.6,
        {
          leaf: 0.9,
          ...lids(0),
          eyes: 1.3,
          mouth: 0.3,
          grin: 0.5,
          ...ears(-18, 0),
          fluff: 0.7,
          size: 1.06,
          y: 1,
          lean: 0,
        },
        "io",
      ],
      [
        4.3,
        0.4,
        { ...lids(0), eyes: 1.1, grin: 1.7, mouth: 0.35, blush: 1, ...ears(-12, 0), fluff: 0.4 },
      ],
    ],
    moves: (t, p) => {
      chewing(p, t, 0.3, 0.95, 1.8);
      chewing(p, t, 3.7, 4.3, 2.2);
      p.roll += 2.4 * span(t, 1.2, 3, 0.4) * wave(t, 0.7);
    },
  },
  // Both ears out as wide as they go. If it is very good, and it is, there may be a leaf.
  hopeful: {
    seconds: 6.4,
    held: 2.4,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 4,
          size: 0.98,
          lookY: 1,
          ...lids(0),
          eyes: 1.24,
          ...ears(-16, 0),
          fluff: 0.8,
          grin: 0.8,
          blush: 0.9,
          lean: 1.2,
        },
        "io",
      ],
      [
        4.2,
        0.5,
        {
          y: -2,
          lookY: 0.6,
          ...lids(0),
          eyes: 1.2,
          ...ears(-18, 0),
          fluff: 1,
          grin: 1.6,
          blush: 1,
          roll: 9,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      p.lidL += span(t, 1.4, 2, 0.22);
      p.lidR += span(t, 2.5, 3.1, 0.22);
      p.roll += 4 * span(t, 1, 4.2, 0.4) * wave(t - 1, 0.35);
    },
  },
  // Not okay, and it is sorry it is not. It has one leaf, and it holds it out to you.
  stern: {
    seconds: 7,
    held: 3.9,
    blinks: [],
    slow: [2.1],
    keys: [
      [
        0.3,
        0.9,
        {
          y: 5,
          pitch: -6,
          ...ears(34, 12),
          lean: 3.2,
          ...lids(0.05),
          eyes: 1.14,
          well: 1,
          grin: -0.4,
          lookY: 0.5,
        },
        "io",
      ],
      [
        2.7,
        0.5,
        {
          leaf: 1,
          y: 4,
          pitch: -2,
          ...ears(22, 8),
          lean: 2.6,
          ...lids(0),
          eyes: 1.14,
          well: 0.9,
          grin: 0.3,
          lookY: 0.6,
        },
        "io",
      ],
      [
        3.4,
        0.6,
        {
          leaf: 1,
          size: 1.05,
          y: 2,
          roll: -7,
          pitch: 3,
          ...ears(14, 4),
          lean: 2,
          ...lids(0),
          eyes: 1.14,
          well: 0.7,
          grin: 0.8,
          blush: 0.8,
          lookY: 0.6,
        },
        "io",
      ],
      [5.7, 0.7, { ...ears(8, 4), well: 0.3, ...lids(0), grin: 1, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      p.pitch += 5 * span(t, 4.1, 4.6, 0.2) + 5 * span(t, 4.7, 5.2, 0.2);
    },
  },
  // Perhaps from the side. Perhaps from further round. It is now looking at it the wrong way up, nearly.
  confused: {
    seconds: 6.6,
    held: 3.6,
    blinks: [2.1, 3.9],
    keys: [
      [0.3, 0.7, { roll: -11, ...lids(0), ...ears(4, 0), grin: 0.6, lookY: 0.3 }, "io"],
      [
        1.5,
        0.6,
        { roll: -21, x: 3, ...lids(0), eyes: 1.08, ...ears(4, 0), grin: 0.5, lookY: 0.3 },
        "io",
      ],
      [
        2.8,
        0.6,
        {
          roll: -29,
          x: 4,
          y: 2,
          ...lids(0),
          eyes: 1.14,
          earL: 16,
          earR: -14,
          grin: 0.4,
          lookY: 0.3,
        },
        "io",
      ],
      [5, 0.7, { ...lids(0.05), mouth: 0.2, grin: 1.4, blush: 0.9 }, "io"],
    ],
    moves: (t, p) => {
      p.earR += 16 * span(t, 4.1, 4.6, 0.16);
    },
  },
  // It nods off with the leaf still in its mouth, wakes, chews twice so nobody will think so, and is gone.
  sleepy: {
    seconds: 8.8,
    held: 7,
    blinks: [],
    keys: [
      [0.3, 0.6, { leaf: 0.8, ...lids(0.55), lean: 0.9, ...ears(8, 6), grin: 0.8 }, "io"],
      [
        1.7,
        1,
        { leaf: 0.8, ...lids(1), pitch: -14, y: 6, roll: 6, ...ears(18, 8), grin: 0.8 },
        "io",
      ],
      [
        3.2,
        0.2,
        { leaf: 0.8, ...lids(0.15), y: -2, eyes: 1.08, ...ears(-8, 0), grin: 0.7, fluff: 0.4 },
        "out",
      ],
      [
        4.4,
        1.2,
        {
          leaf: 0.7,
          ...lids(1),
          pitch: -13,
          y: 8,
          roll: -13,
          x: -2,
          ...ears(22, 10),
          grin: 1.2,
          blush: 0.8,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      chewing(p, t, 0.6, 1.7, 1.1);
      chewing(p, t, 3.4, 4.4, 1.6);
      const k = ramp(5.8, 6.3, t) * (1 - ramp(8.2, 8.8, t)),
        b = Math.sin((t - 5.8) * 1.8);
      p.y -= 1.7 * k * b;
      p.size += 0.01 * k * b;
      p.leaf -= 0.1 * k;
    },
  },
};

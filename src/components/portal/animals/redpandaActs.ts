// The red panda's feelings, on the same sixteen moments as Karman's, each in its own way: with its white brows, its round
// cheeks and two ears that seldom agree. It is shy and it is brave. When something is too much it stands up as tall as it can,
// which is not very tall, and when somebody has a bad day it comes and puts its cheek next to theirs.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { RedPandaPose as Pose } from "./redpanda";

const ears = (out: number, t = 8) => ({ earL: out, earR: out, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
const brows = (up: number, worry = 0) => ({ browL: up, browR: up, worry });
/** Its brows hop, both at once. */
const wag = (p: Pose, v: number) => {
  p.browL += v;
  p.browR += v;
};

export const REDPANDA_ACTS: Record<Feeling, Act<Pose>> = {
  // Chin down, all eyes. Oh, it is you! Up it comes, one ear and then the other.
  glad: {
    seconds: 5.6,
    held: 3.3,
    blinks: [1.5],
    keys: [
      [
        0.2,
        0.45,
        {
          y: 13,
          pitch: -13,
          lookY: 0.9,
          eyes: 1.12,
          ...ears(52, 16),
          ...brows(0.5, 0.6),
          grin: 0.4,
        },
        "io",
      ],
      [
        1.9,
        0.35,
        {
          y: -5,
          pitch: 3,
          smile: 1,
          grin: 1.6,
          mouth: 0.45,
          blush: 1,
          ...ears(22, 0),
          ...brows(0.9),
          fluff: 0.4,
        },
      ],
      [4.5, 0.6, { grin: 1.4, blush: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      p.roll += 7 * span(t, 2.3, 4.4, 0.3) * wave(t - 2.3, 0.9);
      p.earL += 16 * span(t, 2.4, 2.7, 0.12) + 16 * span(t, 3.4, 3.7, 0.12);
      p.earR += 16 * span(t, 2.8, 3.1, 0.12) + 16 * span(t, 3.8, 4.1, 0.12);
    },
  },
  // Its head goes up and down and round, to see how far away it is. It is that far.
  curious: {
    seconds: 6,
    held: 4,
    blinks: [3.2],
    keys: [
      [
        0.3,
        0.4,
        { yaw: 14, lookX: 0.6, eyes: 1.08, ...ears(20, 0), ...brows(0.4), grin: 0.7 },
        "io",
      ],
      [
        3.4,
        0.4,
        {
          yaw: 17,
          lookX: 0.8,
          eyes: 1.16,
          size: 1.05,
          ...ears(18, -6),
          ...brows(1),
          grin: 1.1,
          blush: 0.6,
        },
      ],
      [5, 0.5, { grin: 1.3, blush: 0.6 }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.7, 3.2, 0.35);
      p.y += 6 * v * wave(t - 0.7, 0.85);
      p.x += 5 * v * Math.cos(Math.PI * 2 * 0.85 * (t - 0.7));
      p.pitch -= 5 * v * wave(t - 0.7, 0.85);
      p.nose += 0.9 * span(t, 3.7, 4.8, 0.2) * Math.max(0, wave(t, 2.6));
    },
  },
  // It could be this. The left brow is for it. It could be that. So is the right one.
  thinking: {
    seconds: 6.8,
    held: 2.2,
    blinks: [3.1],
    keys: [
      [
        0.3,
        0.7,
        {
          pitch: 3,
          roll: -9,
          lookX: -0.7,
          lookY: 0.9,
          earL: 14,
          turnL: 0,
          earR: 46,
          turnR: 14,
          browL: 1.2,
          browR: -0.35,
          grin: 0.4,
        },
        "io",
      ],
      [
        3.3,
        0.6,
        {
          pitch: 3,
          roll: 9,
          lookX: 0.7,
          lookY: 0.9,
          earR: 14,
          turnR: 0,
          earL: 46,
          turnL: 14,
          browR: 1.2,
          browL: -0.35,
          grin: 0.4,
        },
        "io",
      ],
      [5.3, 0.4, { y: -3, eyes: 1.12, grin: 1.4, blush: 0.7, ...ears(18, 0), ...brows(1) }],
    ],
    moves: (t, p) => {
      const v = span(t, 1.1, 3, 0.25) + span(t, 3.9, 5.2, 0.25);
      p.cheek += 0.35 * v * (1 + wave(t, 0.9));
      p.wag += 0.45 * v * wave(t, 0.9);
    },
  },
  // A thin branch, a long way up. Its ears are the pole it balances with, and the tip of its tongue helps.
  focused: {
    seconds: 6.2,
    held: 2.5,
    blinks: [5],
    keys: [
      [
        0.3,
        0.6,
        {
          y: 2,
          size: 1.04,
          ...ears(38, -4),
          low: 0.12,
          grin: 0.5,
          blush: 0.4,
          tongue: 0.32,
          ...brows(-0.25),
        },
        "io",
      ],
      [5.2, 0.5, { grin: 1.3, blush: 0.6, ...brows(0.5) }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.7, 5.2, 0.5),
        w = wave(t - 0.7, 0.55);
      p.roll += 6.5 * v * w;
      p.x -= 4 * v * w;
      p.y -= 2.4 * v * Math.abs(Math.cos(Math.PI * 2 * 0.55 * (t - 0.7)));
      p.earL += 22 * v * w;
      p.earR -= 22 * v * w;
    },
  },
  // At the very top, chin on a branch, and the wind in every white hair.
  calm: {
    seconds: 8,
    held: 3,
    blinks: [],
    slow: [7.1],
    keys: [
      [
        0.3,
        1.1,
        { ...lids(1), y: 5, pitch: -3, ...ears(42, 14), grin: 1.3, blush: 0.7, ...brows(0.2, 0.2) },
        "io",
      ],
      [6.4, 1, { grin: 1.2, blush: 0.6 }, "io"],
    ],
    moves: (t, p) => {
      const v = span(t, 0.9, 6.8, 0.8);
      p.earL += 9 * v * wave(t - 0.9, 0.3);
      p.earR += 9 * v * wave(t - 1.3, 0.3);
      p.roll += 2.6 * v * wave(t - 0.6, 0.3);
      p.fluff += 0.6 * v * Math.max(0, wave(t - 0.4, 0.6));
      p.y -= 1.2 * v * wave(t, 0.28);
    },
  },
  // One long yawn, a lick to put its face right, and a shake down to the last white hair.
  stretch: {
    seconds: 6,
    held: 1.7,
    blinks: [],
    keys: [
      [0.3, 0.6, { y: 5, sx: 1.05, sy: 0.93, ...lids(1), ...ears(52, 24), grin: 0.9 }, "io"],
      [
        1.2,
        0.5,
        {
          y: -4,
          pitch: 14,
          sx: 0.97,
          sy: 1.05,
          ...lids(1),
          mouth: 1,
          tongue: 0.5,
          ...ears(56, 30),
          ...brows(0.8, 0.4),
          grin: 0.8,
        },
        "io",
      ],
      [2.8, 0.35, { lean: 1, eyes: 1.04, grin: 1.1, blush: 0.6 }, "io"],
      [3.7, 0.2, { ...lids(1), fluff: 1, ...ears(40, 16), grin: 1 }, "io"],
      [4.8, 0.4, { grin: 1.4, blush: 0.8 }],
    ],
    moves: (t, p) => {
      const l = span(t, 3.1, 3.55, 0.16);
      p.tongue += l;
      p.mouth += 0.2 * l;
      const s = span(t, 3.7, 4.8, 0.15),
        w = wave(t - 3.7, 4.4);
      p.roll += 10 * s * w;
      p.earL += 18 * s * w;
      p.earR -= 18 * s * w;
    },
  },
  // Down it goes, and up it shoots, brows first: here, here, here.
  idea: {
    seconds: 5.2,
    held: 1.35,
    blinks: [4.3],
    keys: [
      [
        0.2,
        0.35,
        { y: 8, pitch: -8, lookY: 0.8, ...ears(48, 12), ...brows(-0.3), grin: 0.6 },
        "io",
      ],
      [
        1,
        0.24,
        {
          y: -12,
          sy: 1.06,
          sx: 0.97,
          pitch: 5,
          eyes: 1.2,
          ...ears(6, -8),
          ...brows(1.4),
          grin: 1.6,
          mouth: 0.55,
          blush: 0.9,
          fluff: 0.7,
        },
      ],
      [3.4, 0.4, { smile: 1, grin: 1.6, blush: 0.9, ...ears(20, 0), ...brows(0.6) }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 1.7, 0.36, 7) + hop(t, 2.2, 0.36, 6);
      wag(p, -0.9 * (span(t, 1.62, 1.84, 0.08) + span(t, 2.12, 2.34, 0.08)));
    },
  },
  // It rolls right over, is delighted, and rolls the other way. Its ears arrive a little later.
  joy: {
    seconds: 5.8,
    held: 1.3,
    blinks: [],
    keys: [
      [
        0.2,
        0.3,
        {
          smile: 1,
          grin: 1.7,
          mouth: 0.6,
          blush: 1,
          fluff: 0.6,
          cheek: 0.3,
          ...ears(28, 6),
          ...brows(0.9),
        },
      ],
      [4.6, 0.5, { grin: 1.5, blush: 0.9, eyes: 1.06, ...brows(0.4) }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.4, 4.5, 0.4),
        w = wave(t - 0.4, 0.62),
        late = wave(t - 0.62, 0.62);
      p.roll += 24 * v * w;
      p.x += 4 * v * w;
      p.y -= 6 * v * (1 - Math.abs(w));
      p.earL += 20 * v * late;
      p.earR -= 20 * v * late;
    },
  },
  // The top of the tree. Chin up, chest of white fur out, eyes shut. Then one of them opens: did you see?
  proud: {
    seconds: 6.6,
    held: 2.6,
    blinks: [],
    keys: [
      [
        0.3,
        0.5,
        { y: -6, pitch: 6, eyes: 1.05, ...ears(24, 0), grin: 1.2, blush: 0.6, ...brows(0.4) },
        "io",
      ],
      [
        1.1,
        0.8,
        {
          y: -8,
          pitch: 12,
          ...lids(1),
          size: 1.03,
          ...ears(16, 0),
          grin: 1.5,
          blush: 0.9,
          fluff: 0.9,
          cheek: 0.6,
          ...brows(0.7),
        },
        "io",
      ],
      [
        3.4,
        0.3,
        {
          y: -8,
          pitch: 11,
          lidL: 0,
          lidR: 1,
          lookX: 0.3,
          size: 1.03,
          earL: 8,
          turnL: -4,
          earR: 22,
          turnR: 0,
          grin: 1.5,
          blush: 0.9,
          fluff: 0.9,
          cheek: 0.6,
          browL: 1.4,
          browR: 0.3,
        },
      ],
      [
        4.7,
        0.45,
        { y: -5, smile: 1, grin: 1.7, blush: 1, fluff: 0.5, ...ears(18, 0), ...brows(0.8) },
      ],
      [5.7, 0.6, { grin: 1.4, blush: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      p.fluff += 0.3 * span(t, 1.8, 5.4, 0.5) * Math.max(0, wave(t, 0.6));
    },
  },
  // It fell off. It was not high. It shakes the leaves out of its ears and goes back up.
  again: {
    seconds: 6.4,
    held: 4.9,
    blinks: [1.1],
    keys: [
      [
        0.2,
        0.25,
        {
          y: 9,
          roll: 15,
          earL: 62,
          turnL: 20,
          earR: 40,
          turnR: 20,
          eyes: 1.1,
          grin: -0.2,
          lean: 2,
          ...brows(0.2, 0.8),
          well: 0.3,
        },
        "out",
      ],
      [1.5, 0.3, { y: 7, ...lids(1), ...ears(42, 14), fluff: 0.7, grin: 0.5 }, "io"],
      [2.7, 0.4, { y: 7, lookY: 1, pitch: 7, ...ears(18, 0), grin: 0.9, ...brows(0.7) }, "io"],
      [
        4.6,
        0.4,
        { y: -6, eyes: 1.08, ...ears(14, -4), grin: 1.6, blush: 0.9, fluff: 0.3, ...brows(0.9) },
      ],
      [5.7, 0.4, { grin: 1.4, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const s = span(t, 1.7, 2.6, 0.15),
        w = wave(t - 1.7, 4.4);
      p.roll += 9 * s * w;
      p.earL += 18 * s * w;
      p.earR -= 18 * s * w;
      for (const [a, to] of [
        [3.4, -1],
        [3.8, 1],
        [4.2, -1],
      ] as const) {
        const v = span(t, a, a + 0.4, 0.16);
        p.roll += to * 7 * v;
        p.y -= 3 * v;
      }
      p.y -= 5 * span(t, 3.4, 4.75, 0.35);
    },
  },
  // Here. It is warm. It comes close, puts its cheek against yours, and stays.
  okay: {
    seconds: 7.2,
    held: 3.8,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          size: 1.04,
          y: 1,
          eyes: 1.1,
          lean: 1.4,
          ...brows(0.2, 0.8),
          blush: 0.7,
          ...ears(38, 12),
          grin: 0.9,
        },
        "io",
      ],
      [
        1.3,
        1,
        {
          size: 1.08,
          x: -3,
          y: 2,
          roll: -7,
          eyes: 1.08,
          lean: 1.2,
          ...brows(0.2, 0.7),
          blush: 0.8,
          ...ears(42, 14),
          grin: 1.1,
        },
        "io",
      ],
      [
        2.6,
        0.7,
        {
          size: 1.09,
          x: -5,
          y: 2,
          roll: -15,
          ...lids(1),
          blush: 1,
          earL: 60,
          turnL: 20,
          earR: 34,
          turnR: 10,
          ...brows(0.3, 0.4),
          cheek: 0.3,
          grin: 1.4,
        },
        "io",
      ],
      [5.8, 0.7, { size: 1.03, eyes: 1.05, grin: 1.4, blush: 0.9, ...brows(0.4) }, "io"],
    ],
    moves: (t, p) => {
      const v = span(t, 3.2, 5.8, 0.5),
        w = wave(t - 3.2, 0.55);
      p.y -= 2.6 * v * w;
      p.roll -= 2.5 * v * w;
      p.cheek += 0.25 * v * w;
    },
  },
  // It stands up as tall as it gets. It is the least frightening thing you have ever seen.
  amazed: {
    seconds: 6,
    held: 1.1,
    blinks: [2.4],
    keys: [
      [
        0.15,
        0.2,
        {
          y: -14,
          sy: 1.1,
          sx: 0.95,
          eyes: 1.3,
          mouth: 0.75,
          grin: 0.2,
          ...ears(8, -8),
          ...brows(1.6),
          fluff: 1.2,
          pitch: 5,
        },
        "out",
      ],
      [
        2.7,
        0.6,
        {
          y: -4,
          sy: 1.02,
          eyes: 1.26,
          mouth: 0.3,
          grin: 0.8,
          ...ears(16, 0),
          ...brows(1.1),
          fluff: 0.5,
        },
        "io",
      ],
      [4, 0.4, { eyes: 1.12, grin: 1.7, mouth: 0.4, blush: 1, ...ears(20, 0), ...brows(0.8) }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.4, 2.7, 0.3);
      p.roll += 4.5 * v * wave(t - 0.4, 1.1);
      p.x += 2 * v * wave(t - 0.4, 1.1);
      wag(p, 0.6 * span(t, 4.1, 5.4, 0.2) * wave(t - 4.1, 1.8));
    },
  },
  // Chin in, eyes up, breath held. Its cheeks are full of how much it hopes.
  hopeful: {
    seconds: 6.4,
    held: 2,
    blinks: [],
    slow: [3.1],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 7,
          pitch: -13,
          lookY: 1,
          eyes: 1.28,
          lean: 1.4,
          ...ears(46, 12),
          ...brows(0.7, 1),
          cheek: 0.7,
          blush: 0.9,
          grin: 0.6,
        },
        "io",
      ],
      [
        4.3,
        0.45,
        {
          y: -3,
          lookY: 0.6,
          eyes: 1.2,
          ...ears(16, 0),
          ...brows(1.1),
          grin: 1.6,
          blush: 1,
          roll: 7,
        },
      ],
    ],
    moves: (t, p) => {
      const v = span(t, 1.2, 4.2, 0.3);
      p.y += 1.3 * v * wave(t - 1.2, 1.5);
      p.earL -= 22 * span(t, 1.6, 2.4, 0.2);
      p.earR -= 22 * span(t, 2.6, 3.3, 0.2);
    },
  },
  // Not okay. It goes quiet with you, ears down. Then one ear comes up to listen, and it leans in.
  stern: {
    seconds: 7,
    held: 1.9,
    blinks: [],
    slow: [2.4],
    keys: [
      [
        0.3,
        0.9,
        {
          y: 7,
          pitch: -8,
          ...ears(68, 26),
          lean: 3,
          ...brows(0, 1.3),
          eyes: 1.14,
          well: 1,
          grin: -0.5,
          lookY: 0.5,
        },
        "io",
      ],
      [
        3.4,
        0.8,
        {
          size: 1.06,
          y: 3,
          x: 3,
          roll: 11,
          earL: 24,
          turnL: 0,
          earR: 60,
          turnR: 20,
          lean: 2.4,
          ...brows(0.2, 1.1),
          eyes: 1.14,
          well: 0.8,
          grin: 0.3,
          blush: 0.7,
          lookY: 0.5,
        },
        "io",
      ],
      [
        5.5,
        0.7,
        {
          ...ears(38, 10),
          lean: 1,
          ...brows(0.2, 0.5),
          well: 0.4,
          grin: 1,
          blush: 0.8,
          eyes: 1.06,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const v = span(t, 4, 5.6, 0.3);
      p.y += 1.8 * v * Math.max(0, wave(t - 4, 0.65));
      p.earL -= 8 * v * Math.max(0, wave(t - 4, 1.3));
    },
  },
  // One ear heard it over here. The other heard it over there. It forgot to put its tongue away.
  confused: {
    seconds: 6.6,
    held: 3.9,
    blinks: [2.5],
    keys: [
      [
        0.3,
        0.35,
        {
          yaw: 20,
          lookX: 1,
          earL: 40,
          turnL: 14,
          earR: 8,
          turnR: 26,
          browL: 0,
          browR: 1,
          eyes: 1.08,
          grin: 0.5,
        },
        "io",
      ],
      [
        1.5,
        0.35,
        {
          yaw: -20,
          lookX: -1,
          earR: 40,
          turnR: 14,
          earL: 8,
          turnL: 26,
          browR: 0,
          browL: 1,
          eyes: 1.08,
          grin: 0.5,
        },
        "io",
      ],
      [
        2.8,
        0.45,
        {
          roll: 17,
          lookX: 0.3,
          lookY: 0.6,
          eyes: 1.12,
          earL: 10,
          turnL: 0,
          earR: 66,
          turnR: 24,
          browL: 1.4,
          browR: -0.3,
          tongue: 0.34,
          grin: 0.5,
        },
        "io",
      ],
      [5, 0.45, { smile: 1, grin: 1.6, blush: 1, mouth: 0.25, ...brows(0.7) }],
    ],
    moves: (t, p) => {
      p.earR -= 14 * span(t, 3.7, 4, 0.12);
    },
  },
  // It is not asleep. Its chin goes down. It is not asleep! And then, chin tucked in its white cheeks, it is.
  sleepy: {
    seconds: 8.8,
    held: 6.6,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        {
          ...lids(1),
          pitch: 12,
          mouth: 0.95,
          tongue: 0.4,
          ...ears(54, 26),
          ...brows(0.6, 0.4),
          grin: 0.8,
        },
        "io",
      ],
      [1.7, 1, { ...lids(1), y: 7, pitch: -12, ...ears(48, 18), grin: 0.9 }, "io"],
      [3.1, 0.25, { y: -2, eyes: 1.1, ...ears(20, 0), ...brows(1), grin: 0.8 }],
      [
        3.9,
        1.3,
        {
          ...lids(1),
          y: 10,
          pitch: -16,
          roll: 8,
          size: 0.97,
          ...ears(58, 22),
          cheek: 0.6,
          fluff: 0.5,
          ...brows(-0.2, 0.3),
          grin: 1.2,
          blush: 0.8,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(5.2, 5.8, t) * (1 - ramp(8.2, 8.8, t)),
        b = Math.sin((t - 5.2) * 1.9);
      p.y -= 1.6 * k * b;
      p.cheek += 0.3 * k * b;
      p.earL -= 14 * span(t, 7, 7.3, 0.12);
    },
  },
};

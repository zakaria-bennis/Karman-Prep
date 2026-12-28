// The bear's feelings, on the same sixteen moments as Karman's, each in a bear's own way: heavy, slow to start and hard to stop.
// It stands up to see, it scratches its back, it shakes off the river, its lower lip gives it away, and it hugs.
import type { BearPose as Pose } from "./bear";
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";

const ears = (v: number, t = 0) => ({ earL: v, earR: v, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
const sniff = (p: Pose, t: number, a: number, b: number, hz = 2, k = 1) => {
  const v = k * span(t, a, b, 0.25) * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
  p.nose += v * 0.6;
  p.puff += v * 0.7;
};
/** Its tongue goes once round its lips. */
const lick = (p: Pose, t: number, a: number, takes = 0.9) => {
  const k = span(t, a, a + takes, 0.16);
  p.tongue = Math.max(p.tongue, k);
  p.lick += k * Math.cos(((t - a) / takes) * Math.PI) * -1;
  p.mouth += 0.12 * k;
};
/** The whole head shakes, and the fur follows. */
const shake = (p: Pose, t: number, a: number, b: number, hz = 4.4, k = 1) => {
  const v = k * span(t, a, b, 0.2);
  p.roll += 13 * v * wave(t - a, hz);
  p.fluff += 0.55 * v;
  p.earL += 26 * v * wave(t - a - 0.06, hz);
  p.earR -= 26 * v * wave(t - a - 0.06, hz);
};
const thud = (p: Pose, t: number, a: number, k = 1) => {
  const v = k * span(t, a, a + 0.3, 0.08);
  p.y += 5 * v;
  p.sy -= 0.1 * v;
  p.sx += 0.08 * v;
};

export const BEAR_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: it stands up on its hind legs to see who it is. Oh, it's you.
  glad: {
    seconds: 5.4,
    held: 2.45,
    blinks: [1.35, 4.6],
    keys: [
      [0.2, 0.3, { y: 6, sy: 0.95, sx: 1.04, pitch: -5 }, "io"],
      [0.55, 0.5, { y: -16, pitch: 6, ...ears(-14), nose: 0.6, grin: 0.4, eyes: 1.06 }],
      [1.9, 0.45, { y: -9, pitch: -3, smile: 1, blush: 1, grin: 1.4, mouth: 0.42, ...ears(6) }],
      [3.6, 0.6, { roll: 5, grin: 1, blush: 0.85 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.9, 1.8, 2.2);
      for (const a of [2.35, 2.8]) p.pitch -= 9 * span(t, a, a + 0.4, 0.17);
    },
  },
  // Its lips go ahead and feel their way, first here, then there.
  curious: {
    seconds: 6.2,
    held: 1.7,
    blinks: [3.1],
    keys: [
      [
        0.3,
        0.6,
        {
          yaw: -14,
          wag: -0.9,
          reach: 1,
          lip: 0.8,
          nose: 0.4,
          y: 3,
          roll: -5,
          lookX: -0.7,
          earR: -10,
          turnL: 34,
          grin: 0.2,
          eyes: 1.04,
        },
        "io",
      ],
      [
        2.4,
        0.6,
        {
          yaw: 15,
          wag: 0.9,
          reach: 1,
          lip: 0.8,
          nose: 0.7,
          y: 2,
          roll: 6,
          lookX: 0.7,
          earL: -10,
          turnR: 34,
          grin: 0.2,
          eyes: 1.04,
        },
        "io",
      ],
      [
        4.3,
        0.55,
        { size: 1.12, y: 4, reach: 0.6, nose: 0.2, eyes: 1.1, grin: 1, ...ears(-12) },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.8, 2.3, 2.4);
      sniff(p, t, 2.9, 4.2, 2.4);
      const k = span(t, 1, 4.1, 0.3);
      p.lip += 0.25 * k * wave(t, 2.4);
      lick(p, t, 5.1, 0.7);
    },
  },
  // Its lower lip comes out and its great head swings from side to side, slow as a clock.
  thinking: {
    seconds: 6.8,
    held: 2.5,
    blinks: [3.4],
    keys: [
      [
        0.3,
        0.7,
        { lip: 1, grin: -0.1, lookY: 0.9, pitch: 5, earL: 10, turnR: 40, blush: 0.4 },
        "io",
      ],
      [5.7, 0.45, { grin: 0.9, ...ears(-10) }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.7, 5.5, 0.7),
        a = (t - 0.7) * Math.PI * 2 * 0.3;
      p.roll += 9 * k * Math.sin(a);
      p.x += 5 * k * Math.sin(a);
      p.lookX += 0.7 * k * Math.sin(a - 0.5);
      p.turnR += 40 * span(t, 3.8, 4.4, 0.14);
    },
  },
  // As it stands over a river: quite still, everything pointed at one place.
  focused: {
    seconds: 5.6,
    held: 2.2,
    blinks: [4.8],
    keys: [
      [
        0.3,
        0.7,
        {
          pitch: -11,
          y: 5,
          size: 1.07,
          ...ears(-16),
          ...lids(0.26),
          lean: -0.9,
          low: 0.14,
          grin: 0.1,
          lip: 0.05,
          lookY: 0.4,
          reach: 0.4,
        },
        "io",
      ],
      [4.3, 0.45, { grin: 1, ...ears(-4) }],
    ],
    moves: (t, p) => {
      p.lookX += 0.6 * span(t, 1.3, 3.8, 0.4) * wave(t - 1.3, 0.4);
      p.turnL += 44 * span(t, 2.6, 3.2, 0.14);
    },
  },
  // It breathes from very far down. The jowls fill, and out it goes through its lips.
  calm: {
    seconds: 8,
    held: 2.05,
    blinks: [],
    slow: [6.7],
    keys: [
      [0.3, 1.1, { ...lids(1), y: 2, grin: 0.8, pitch: -2, ...ears(10), blush: 0.6 }, "io"],
      [6, 1, { grin: 0.8 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.1, 6.1, 0.5),
        b = Math.sin((t - 1.1) * 1.5);
      p.y -= 3 * k * b;
      p.puff += 2.1 * k * Math.max(0, b);
      p.size += 0.02 * k * b;
      p.lip += 0.6 * k * Math.max(0, -b);
      p.reach += 0.4 * k * Math.max(0, -b);
      p.fluff += 0.3 * k * Math.max(0, b);
    },
  },
  // A break: it finds a tree for its back. Up and down, up and down, and nothing was ever so good.
  stretch: {
    seconds: 6,
    held: 1.75,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        {
          pitch: 14,
          y: -4,
          smile: 1,
          grin: 1.2,
          mouth: 0.45,
          tongue: 0.75,
          lick: 0.55,
          ...ears(20),
          blush: 0.8,
        },
        "io",
      ],
      [3.7, 0.4, { y: 3, grin: 0.6, ...lids(0.2) }, "io"],
      [4.9, 0.4, { grin: 1, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.8, 3.6, 0.25);
      p.y += 9 * k * wave(t - 0.8, 1.7);
      p.roll += 7 * k * wave(t - 0.8, 0.85);
      p.x += 4 * k * wave(t - 0.8, 0.85);
      shake(p, t, 3.9, 4.8, 4.2, 0.8);
    },
  },
  // It takes a moment to arrive. Then up go both ears, and it licks its lips.
  idea: {
    seconds: 5.4,
    held: 1.32,
    blinks: [4.5],
    keys: [
      [0.2, 0.35, { lip: 0.8, lookY: 0.7, grin: 0, ...lids(0.25), roll: -6, y: 2 }, "io"],
      [
        1,
        0.22,
        { ...ears(-26), eyes: 1.18, y: -10, pitch: 7, lookY: 0.8, mouth: 0.45, grin: 1.1, lip: 0 },
      ],
      [2.7, 0.35, { smile: 1, blush: 1, grin: 1.3, mouth: 0.25, ...ears(-6) }],
      [4.1, 0.4, { grin: 1, blush: 0.8 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 1.02, 0.42, 9);
      thud(p, t, 1.42, 0.8);
      lick(p, t, 1.75, 0.9);
    },
  },
  // It dances. Not lightly: the ground knows about it.
  joy: {
    seconds: 5.8,
    held: 1.02,
    blinks: [5],
    keys: [
      [0.2, 0.3, { smile: 1, blush: 1, grin: 1.5, mouth: 0.7, y: -8, ...ears(-6) }],
      [4, 0.5, { grin: 1.2, blush: 0.95 }],
    ],
    moves: (t, p) => {
      [0.7, 1.3, 1.9, 2.5, 3.1].forEach((a, i) => {
        const way = i % 2 ? -1 : 1,
          u = (t - a) / 0.56;
        p.y += hop(t, a, 0.5, 15);
        if (u > 0 && u < 1) {
          const k = Math.sin(u * Math.PI);
          p.roll += way * 15 * k;
          p.x += way * 9 * k;
        }
        thud(p, t, a + 0.46, 0.9);
      });
    },
  },
  // On its hind legs, as tall as it goes, and it lets you look.
  proud: {
    seconds: 6.2,
    held: 1.85,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        {
          y: -13,
          sy: 1.05,
          sx: 1.03,
          pitch: 12,
          nose: 0.4,
          ...lids(1),
          grin: 1.2,
          blush: 0.9,
          puff: 1,
          fluff: 0.6,
          ...ears(4),
          size: 1.04,
        },
      ],
      [
        2.7,
        0.6,
        {
          y: -11,
          sy: 1.03,
          sx: 1.03,
          pitch: 6,
          yaw: -12,
          ...lids(0.4),
          grin: 1.2,
          blush: 0.9,
          fluff: 0.5,
          size: 1.04,
        },
        "io",
      ],
      [4.2, 0.6, { y: -5, smile: 1, grin: 1.3, blush: 1 }, "io"],
      [5.4, 0.5, { grin: 1 }],
    ],
    moves: (t, p) => {
      p.pitch -= 7 * span(t, 1.95, 2.55, 0.25);
      p.puff += 0.9 * span(t, 0.9, 1.7, 0.3);
    },
  },
  // It comes out of the river, shakes off the whole of it, and goes back in.
  again: {
    seconds: 5.6,
    held: 2.95,
    blinks: [],
    keys: [
      [
        0.25,
        0.5,
        {
          y: 6,
          pitch: -9,
          ...ears(34),
          grin: -0.5,
          lip: 0.6,
          ...lids(0.15),
          lean: 3,
          eyes: 1.08,
          well: 0.5,
        },
        "io",
      ],
      [1.2, 0.3, { y: 2, ...lids(1), grin: 0.2, ...ears(10) }, "io"],
      [
        2.6,
        0.3,
        {
          size: 1.1,
          y: 0,
          pitch: -6,
          ...ears(-14),
          ...lids(0.18),
          lean: -1.2,
          grin: 1.1,
          blush: 0.8,
          puff: 0.6,
        },
      ],
      [4.6, 0.4, { grin: 1, blush: 0.7 }],
    ],
    moves: (t, p) => {
      shake(p, t, 1.35, 2.6, 4.6, 1.15);
      p.puff += 1.6 * span(t, 3.1, 3.6, 0.15);
      thud(p, t, 3.6);
      p.y += hop(t, 3.25, 0.36, 10);
    },
  },
  // A bear's answer to most things: it comes close, folds itself round you, and stays a while.
  okay: {
    seconds: 6.8,
    held: 2.4,
    blinks: [],
    keys: [
      [
        0.3,
        0.7,
        { size: 1.08, y: 1, roll: 6, grin: 0.7, eyes: 1.06, blush: 0.8, lean: 0.6, ...ears(8) },
        "io",
      ],
      [
        1.4,
        0.7,
        {
          size: 1.2,
          sx: 1.06,
          y: 5,
          roll: 13,
          x: 3,
          smile: 1,
          grin: 1,
          blush: 1,
          ...ears(22),
          puff: 0.5,
        },
        "io",
      ],
      [5, 0.7, { size: 1.04, roll: 4, grin: 1, blush: 0.9, eyes: 1.04 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 2.4, 4.9, 0.35);
      p.sx += 0.035 * k * (0.5 - 0.5 * Math.cos((t - 2.4) * Math.PI * 2 * 0.8));
      p.roll += 3 * k * wave(t - 2.4, 0.4);
    },
  },
  // Its legs give way. It sits down, plump, and its jaw goes on without it.
  amazed: {
    seconds: 6,
    held: 1.35,
    blinks: [2.5, 2.75],
    keys: [
      [0.15, 0.16, { ...ears(-28), eyes: 1.3, y: -8, grin: 0.2, lip: 0 }, "out"],
      [0.72, 0.3, { ...ears(-20), eyes: 1.3, y: 6, mouth: 1, grin: 0, lip: 0.3, fluff: 0.7 }],
      [3.2, 0.45, { size: 1.08, y: 1, eyes: 1.2, mouth: 0.4, grin: 1.1, ...ears(-24), reach: 0.5 }],
      [4.7, 0.45, { grin: 1.4, blush: 1, mouth: 0.2 }],
    ],
    moves: (t, p) => {
      thud(p, t, 0.78, 1.5);
      p.mouth += 0.06 * span(t, 1.2, 2.4, 0.2) * wave(t, 3);
      sniff(p, t, 3.5, 4.5, 2.6);
    },
  },
  // Its lower lip comes out, and trembles a little. It has never failed.
  hopeful: {
    seconds: 6.4,
    held: 2.3,
    blinks: [3],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 6,
          size: 0.96,
          pitch: -11,
          lookY: 1,
          eyes: 1.22,
          lip: 1,
          grin: -0.4,
          ...ears(26),
          blush: 0.9,
        },
        "io",
      ],
      [
        2.6,
        0.45,
        {
          y: 5,
          size: 0.98,
          pitch: -9,
          roll: 9,
          lookY: 1,
          eyes: 1.26,
          lip: 1,
          grin: -0.1,
          ...ears(18),
          blush: 1,
        },
        "io",
      ],
      [
        4.6,
        0.5,
        { y: 0, pitch: -3, lookY: 0.7, eyes: 1.18, grin: 1.2, blush: 1, ...ears(-10) },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.2, 2.5, 0.2) + span(t, 3.3, 4.4, 0.2);
      p.lip += 0.1 * k * wave(t, 7);
      p.puff += 0.15 * k * wave(t, 7);
    },
  },
  // Not okay, and it is sorry for it: its lower lip comes out, and its whole big head goes slowly, no.
  stern: {
    seconds: 6.2,
    held: 1.35,
    blinks: [5.2],
    slow: [3.1],
    keys: [
      [
        0.3,
        0.8,
        {
          pitch: -7,
          y: 4,
          ...ears(34),
          ...lids(0.14),
          lean: 3.2,
          eyes: 1.14,
          well: 1,
          grin: -0.7,
          lip: 0.8,
          lookY: 0.4,
        },
        "io",
      ],
      [
        4.5,
        0.7,
        { ...ears(8), eyes: 1.08, well: 0.6, grin: 0.4, lip: 0.2, roll: -5, blush: 0.75 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.5, 3.2, 0.4);
      p.yaw += 12 * k * wave(t - 1.5, 0.85);
      p.roll += 2 * k * wave(t - 1.5, 0.85);
      p.puff += 0.9 * span(t, 3.4, 4.2, 0.3);
    },
  },
  // It sits down to it, tips its head, forgets its tongue, and looks round in case the answer is behind.
  confused: {
    seconds: 6.4,
    held: 1.35,
    blinks: [2.2],
    keys: [
      [
        0.3,
        0.55,
        {
          roll: 16,
          earL: -16,
          earR: 34,
          lookX: 0.3,
          lookY: 0.7,
          grin: 0,
          tongue: 0.6,
          mouth: 0.14,
          eyes: 1.08,
          lidL: 0.22,
        },
      ],
      [
        2.5,
        0.55,
        {
          yaw: 26,
          pitch: 3,
          roll: -4,
          lookX: 1,
          turnR: 30,
          ...{ earL: -10 },
          grin: -0.3,
          lip: 0.6,
        },
        "io",
      ],
      [
        3.9,
        0.5,
        {
          roll: -13,
          earL: 34,
          earR: -16,
          lookX: -0.3,
          lookY: 0.6,
          grin: -0.3,
          lip: 0.7,
          eyes: 1.08,
          lidR: 0.22,
        },
        "io",
      ],
      [5.3, 0.45, { grin: 1, blush: 0.95 }],
    ],
    moves: (t, p) => {
      p.turnL += 40 * span(t, 4.4, 4.9, 0.12);
    },
  },
  // Winter is coming. It nods, catches itself, and then it is gone, its lip flapping with every breath.
  sleepy: {
    seconds: 8.4,
    held: 6.1,
    blinks: [],
    keys: [
      [0.3, 1, { ...lids(0.6), y: 4, pitch: -6, ...ears(16), grin: 0.2 }, "io"],
      [
        1.6,
        0.35,
        { ...lids(1), pitch: 12, y: -2, mouth: 1, grin: 0.3, ...ears(26), puff: 0.6 },
        "io",
      ],
      [3, 0.5, { ...lids(0.7), y: 5, pitch: -8, ...ears(18), grin: 0.3 }, "io"],
      [
        4,
        0.9,
        {
          ...lids(1),
          y: 9,
          pitch: -13,
          roll: 12,
          x: 3,
          ...ears(30),
          grin: 0.6,
          blush: 0.75,
          lip: 0.3,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      lick(p, t, 3.3, 0.7);
      const k = ramp(4.9, 5.4, t) * (1 - ramp(7.9, 8.4, t)),
        b = Math.sin((t - 4.9) * 2.1);
      p.y -= 1.8 * k * b;
      p.puff += 1.2 * k * Math.max(0, b);
      const out = k * Math.max(0, -b);
      p.lip += out * (0.6 + 0.35 * wave(t, 8));
      p.mouth += 0.14 * out;
    },
  },
};

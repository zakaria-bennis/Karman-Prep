// The red panda's feelings from hello to the idea: before a result and while the student works. The rest are in
// redpandaActs.ts, with what they are all like.
import type { RedPandaPose as Pose } from "./redpanda";
import { ears, lids, brows, wag } from "./redpandaMoves";
import type { Act, Feeling } from "./kinds";
import { hop, span, wave } from "./play";

export const REDPANDA_AT_WORK: Pick<
  Record<Feeling, Act<Pose>>,
  "glad" | "curious" | "thinking" | "focused" | "calm" | "stretch" | "idea"
> = {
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
};

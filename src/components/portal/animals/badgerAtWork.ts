// The badger's feelings from hello to the idea: before a result and while the student works. The rest are in
// badgerActs.ts, with what they are all like.
import type { BadgerPose as Pose } from "./badger";
import { ears, lids, sniff, dig, shake } from "./badgerMoves";
import type { Act, Feeling } from "./kinds";
import { hop, span, wave } from "./play";

export const BADGER_AT_WORK: Pick<
  Record<Feeling, Act<Pose>>,
  "glad" | "curious" | "thinking" | "focused" | "calm" | "stretch" | "idea"
> = {
  // Hello: its nose arrives first, and knows you before its eyes do.
  glad: {
    seconds: 5.2,
    held: 2.5,
    blinks: [1.5, 4.5],
    keys: [
      [
        0.2,
        0.45,
        { y: 5, pitch: 6, nose: 0.9, reach: 0.6, grin: 0.3, ...ears(-14), eyes: 0.96 },
        "io",
      ],
      [
        1.75,
        0.3,
        { y: -7, pitch: -2, smile: 1, blush: 1, grin: 1.5, mouth: 0.4, fluff: 0.45, ...ears(-6) },
      ],
      [3.5, 0.5, { grin: 1.2, blush: 0.8, roll: -4 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.6, 1.7, 3.4, 1.4);
      for (const a of [2.1, 2.5, 2.9])
        p.roll += 6 * span(t, a, a + 0.36, 0.15) * (a === 2.5 ? -1 : 1);
    },
  },
  // Its nose is on a trail, close to the ground, all the way over there. It ends at you.
  curious: {
    seconds: 6.2,
    held: 1.9,
    blinks: [2.7],
    keys: [
      [
        0.3,
        0.55,
        {
          yaw: -22,
          wag: -0.7,
          reach: 1,
          y: 8,
          pitch: -5,
          roll: -4,
          lookX: -0.5,
          grin: 0.3,
          ...ears(8),
          turnL: 30,
        },
        "io",
      ],
      [
        1.4,
        1.5,
        {
          yaw: 20,
          wag: 0.7,
          reach: 1,
          y: 8,
          pitch: -5,
          roll: 4,
          lookX: 0.5,
          grin: 0.3,
          ...ears(8),
          turnR: 30,
        },
        "io",
      ],
      [
        3.4,
        0.6,
        { size: 1.16, y: 6, reach: 0.9, nose: 0.4, eyes: 1.14, grin: 0.5, ...ears(-16) },
        "io",
      ],
      [5, 0.45, { grin: 1.3, blush: 0.8, size: 1.03 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.7, 3.2, 4.2, 1.5);
      sniff(p, t, 3.9, 4.8, 3.4, 1);
    },
  },
  // It turns the thing over with its snout, this way, that way, and grumbles about it.
  thinking: {
    seconds: 6.6,
    held: 2.6,
    blinks: [3.8],
    keys: [
      [
        0.3,
        0.6,
        {
          pitch: -6,
          y: 4,
          lookY: 0.7,
          lookX: -0.5,
          wag: -0.6,
          grin: -0.1,
          lidL: 0.3,
          earL: -8,
          earR: 16,
          blush: 0.35,
        },
        "io",
      ],
      [
        2.9,
        0.6,
        {
          pitch: -6,
          y: 4,
          lookY: 0.7,
          lookX: 0.5,
          wag: 0.6,
          grin: -0.1,
          lidR: 0.3,
          earR: -8,
          earL: 16,
          blush: 0.35,
        },
        "io",
      ],
      [5.4, 0.45, { pitch: 3, grin: 1, eyes: 1.06, ...ears(-12) }],
    ],
    moves: (t, p) => {
      const k = span(t, 1, 5.2, 0.4);
      p.mouth +=
        0.09 * k * Math.max(0, wave(t, 3.1)) * span(t, 1.4, 2.3, 0.1) +
        0.09 * k * Math.max(0, wave(t, 3.1)) * span(t, 3.9, 4.8, 0.1);
      p.roll += 5 * k * wave(t - 1, 0.24);
    },
  },
  // It digs. Steady, one after the other, and stops only to look at how far it is.
  focused: {
    seconds: 6,
    held: 4.05,
    blinks: [3.4],
    keys: [
      [
        0.3,
        0.5,
        {
          y: 4,
          pitch: -6,
          ...lids(0.14),
          lean: 0.6,
          low: 0.16,
          eyes: 1.05,
          grin: 0.5,
          ...ears(20),
          earth: 0.4,
        },
        "io",
      ],
      [
        3,
        0.4,
        {
          y: -2,
          pitch: 1,
          ...lids(0.08),
          low: 0.12,
          lean: 0.4,
          grin: 0.8,
          ...ears(-10),
          earth: 1,
          size: 1.05,
        },
      ],
      [4.9, 0.45, { grin: 1.1, earth: 0.8 }],
    ],
    moves: (t, p) => {
      dig(p, t, 0.8, 2.9, 2.2, 0.9);
      sniff(p, t, 3.6, 4.6, 2.6, 0.8);
    },
  },
  // Evening outside the burrow. It lets its chin down, and its fur, and listens to the wood.
  calm: {
    seconds: 8,
    held: 2.6,
    blinks: [],
    slow: [6.8],
    keys: [
      [
        0.3,
        1.1,
        { ...lids(1), y: 5, pitch: 3, grin: 0.8, ...ears(6), blush: 0.6, nose: 0.3 },
        "io",
      ],
      [6.1, 1, { grin: 0.9 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.1, 6.2, 0.6),
        b = Math.sin((t - 1.1) * 1.55);
      p.y -= 2.4 * k * b;
      p.nose += 0.3 * k * b;
      p.fluff += 0.35 * k * Math.max(0, b);
      p.turnL += 40 * span(t, 2.9, 3.6, 0.2);
      p.turnR += 40 * span(t, 4.4, 5.1, 0.2);
    },
  },
  // The first thing a badger does when it comes out at night: a scratch, long, and with its whole heart.
  stretch: {
    seconds: 5.8,
    held: 1.7,
    blinks: [],
    keys: [
      [
        0.3,
        0.45,
        {
          pitch: 10,
          roll: 15,
          x: 2,
          y: -3,
          smile: 1,
          grin: 1,
          mouth: 0.3,
          tongue: 0.5,
          earL: 24,
          earR: -10,
          blush: 0.7,
        },
        "io",
      ],
      [
        2.3,
        0.45,
        {
          pitch: 10,
          roll: -15,
          x: -2,
          y: -3,
          smile: 1,
          grin: 1,
          mouth: 0.3,
          tongue: 0.5,
          earR: 24,
          earL: -10,
          blush: 0.7,
        },
        "io",
      ],
      [3.9, 0.35, { grin: 0.7, ...lids(0.3) }, "io"],
      [4.8, 0.4, { grin: 1.2, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.75, 2.3, 0.15) + span(t, 2.75, 3.85, 0.15);
      p.roll += 3.4 * k * wave(t, 7);
      p.y += 1.6 * k * wave(t, 7);
      p.fluff += 0.5 * k;
      shake(p, t, 4, 4.75, 5.4, 0.7);
    },
  },
  // Its nose hits on something. It digs, twice, and comes up with it all over its face.
  idea: {
    seconds: 5.4,
    held: 2.35,
    blinks: [4.4],
    keys: [
      [0.2, 0.25, { nose: 1, eyes: 1.14, ...ears(-24), grin: 0.2, y: -3 }],
      [
        0.75,
        0.25,
        {
          y: 7,
          pitch: -8,
          grin: 0.3,
          ...ears(14),
          ...lids(0.12),
          lean: 0.6,
          eyes: 1.05,
          earth: 0.6,
        },
        "io",
      ],
      [
        1.75,
        0.24,
        {
          y: -13,
          pitch: 8,
          nose: 0.5,
          eyes: 1.2,
          grin: 1.4,
          mouth: 0.55,
          earth: 1,
          ...ears(-20),
          blush: 0.9,
        },
      ],
      [3.6, 0.4, { smile: 1, grin: 1.3, earth: 0.9, blush: 0.9 }],
    ],
    moves: (t, p) => {
      dig(p, t, 0.8, 1.72, 3.2, 0.9);
      p.y += hop(t, 1.78, 0.4, 7);
    },
  },
};

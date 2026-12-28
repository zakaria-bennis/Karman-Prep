// The rabbit's feelings, on the same sixteen moments as Karman's, each in a rabbit's own way: its ears point, fold and lie
// flat one at a time, its nose goes, they slide down its back when a thing is not right, and it leaps and twists when all is well.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { RabbitPose as Pose } from "./rabbit";

/** The nose going: quick when it is keen, slow at rest. */
const sniff = (p: Pose, t: number, a: number, b: number, hz = 3.6, k = 1) => {
  p.nose += k * span(t, a, b, 0.25) * (0.5 - 0.5 * Math.cos((t - a) * Math.PI * 2 * hz));
};
/** A leap with a twist at the top, ears flying. */
const binky = (p: Pose, t: number, a: number, d: number, h: number, way: number) => {
  const u = (t - a) / d,
    down = span(t, a - 0.16, a + 0.04, 0.08),
    land = span(t, a + d - 0.02, a + d + 0.18, 0.08);
  p.y += hop(t, a, d, h);
  if (u > 0 && u < 1) {
    const k = Math.sin(u * Math.PI);
    p.roll += way * 24 * k;
    p.yaw += -way * 20 * Math.sin(u * Math.PI * 2);
    p.earL += (way < 0 ? 40 : 14) * k;
    p.earR += (way > 0 ? 40 : 14) * k;
  }
  p.sy += -0.12 * down - 0.13 * land;
  p.sx += 0.08 * down + 0.09 * land;
  p.earL += 22 * land;
  p.earR += 22 * land;
};

export const RABBIT_ACTS: Record<Feeling, Act<Pose>> = {
  // Hello: one ear up, then the other, and they wave.
  glad: {
    seconds: 5,
    held: 1.5,
    blinks: [4.2],
    keys: [
      [0.15, 0.22, { foldL: 0.95, foldR: 0.95, y: 4, sy: 0.95 }, "out"],
      [0.5, 0.26, { foldL: 0, foldR: 0.95, grin: 0.8, tall: 1.06 }],
      [0.8, 0.26, { smile: 1, blush: 1, grin: 1.1, mouth: 0.35, tall: 1.08, pitch: 5 }],
      [2.5, 0.4, { roll: 6, grin: 0.8, blush: 0.9 }],
    ],
    moves: (t, p) => {
      const k = span(t, 1.05, 2.4, 0.2);
      p.earR += 26 * k * (0.5 + 0.5 * wave(t, 2));
      p.foldR += 0.3 * k * (0.5 + 0.5 * wave(t + 0.1, 2));
      p.y += hop(t, 1.05, 0.28, 6);
      sniff(p, t, 2.7, 4.8, 3);
    },
  },
  // One ear swings round to listen, then the other the other way; then in it comes, nose first.
  curious: {
    seconds: 6,
    held: 1.4,
    blinks: [2.1],
    keys: [
      [0.3, 0.35, { turnL: 72, earL: 16, roll: 6, lookX: -0.8, eyes: 1.05 }],
      [1.7, 0.4, { turnR: 72, earR: 16, roll: -6, lookX: 0.8, eyes: 1.05 }],
      [3.2, 0.45, { size: 1.12, y: 3, pitch: -6, earL: -6, earR: -6, eyes: 1.12, tall: 1.05 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.6, 3, 3);
      sniff(p, t, 3.5, 5.8, 5.2, 1.3);
      p.roll += 5 * span(t, 3.6, 5.6, 0.3) * wave(t - 3.6, 0.75);
    },
  },
  // An ear comes down slowly as it weighs one side, goes up, and the other comes down for the other.
  thinking: {
    seconds: 6.4,
    held: 2,
    blinks: [3.4],
    keys: [
      [
        0.3,
        0.7,
        {
          foldL: 0.75,
          earL: 10,
          yaw: -14,
          pitch: 7,
          lookX: -0.7,
          lookY: 0.9,
          grin: -0.1,
          roll: -4,
        },
        "io",
      ],
      [
        3.1,
        0.7,
        { foldR: 0.75, earR: 10, yaw: 14, pitch: 7, lookX: 0.7, lookY: 0.9, grin: -0.1, roll: 4 },
        "io",
      ],
      [5.4, 0.4, { tall: 1.06, grin: 0.6 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 1, 2.9, 1.5, 0.9);
      sniff(p, t, 3.9, 5.3, 1.5, 0.9);
      p.puff += 0.5 * (span(t, 1.2, 2.4) + span(t, 4, 5)) * (0.5 + 0.5 * wave(t, 0.8));
    },
  },
  // It freezes, as a rabbit does: both ears forward, nothing moves, not even its nose.
  focused: {
    seconds: 5.4,
    held: 2,
    blinks: [4.6],
    keys: [
      [0.3, 0.22, { earL: -9, earR: -9, tall: 1.14, eyes: 1.06, y: -3, grin: 0 }],
      [
        1.3,
        0.4,
        {
          earL: -9,
          earR: -9,
          tall: 1.1,
          size: 1.08,
          y: 3,
          pitch: -7,
          lidL: 0.26,
          lidR: 0.26,
          lean: -0.6,
          low: 0.14,
          grin: 0.1,
        },
      ],
      [4, 0.4, { grin: 0.6, tall: 1.03 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 3.9, 5.2, 4, 1);
      p.turnL += 34 * span(t, 2.6, 3.2, 0.16);
    },
  },
  // Its ears go down along its back, its eyes shut, and it chews on nothing at all.
  calm: {
    seconds: 7.8,
    held: 2.4,
    blinks: [],
    slow: [6.4],
    keys: [
      [
        0.3,
        1.2,
        { earL: 62, earR: 62, turnL: 20, turnR: 20, lidL: 1, lidR: 1, y: 3, grin: 0.7, tall: 0.95 },
        "io",
      ],
      [5.7, 0.9, { earL: 24, earR: 24, grin: 0.7 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 1.6, 5.6, 0.6),
        b = Math.sin((t - 1.6) * 1.7);
      p.puff += 0.45 * k * (0.5 + 0.5 * b);
      p.y -= 1.4 * k * b;
      p.earL += 4 * k * b;
      p.earR += 4 * k * b;
      p.x += 0.7 * k * wave(t, 1.6);
      sniff(p, t, 1.8, 5.4, 1.6, 0.6);
    },
  },
  // Ears as tall as they go, a yawn with all its teeth, and a good shake.
  stretch: {
    seconds: 5.6,
    held: 1.6,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        { tall: 1.26, earL: -4, earR: -4, sy: 1.12, sx: 0.94, y: -4, lidL: 1, lidR: 1, pitch: 6 },
        "io",
      ],
      [
        1.1,
        0.5,
        {
          tall: 1.12,
          earL: 44,
          earR: 44,
          mouth: 1,
          lidL: 1,
          lidR: 1,
          pitch: 12,
          grin: 0.4,
          nose: 0.8,
        },
        "io",
      ],
      [2.5, 0.35, { grin: 0.6 }],
    ],
    moves: (t, p) => {
      const k = span(t, 2.7, 3.6, 0.18);
      p.roll += 11 * k * wave(t, 5.5);
      p.earL += 18 * k;
      p.earR += 18 * k;
      p.lidL = Math.max(p.lidL, k);
      p.lidR = Math.max(p.lidR, k);
      sniff(p, t, 3.9, 5.4, 3);
    },
  },
  // Both ears shoot up so hard that it leaves the ground.
  idea: {
    seconds: 5,
    held: 0.95,
    blinks: [4],
    keys: [
      [0.2, 0.3, { foldL: 0.7, foldR: 0.7, earL: 12, earR: 12, lookY: 0.6, y: 3 }, "io"],
      [
        0.68,
        0.2,
        {
          tall: 1.32,
          earL: -5,
          earR: -5,
          eyes: 1.16,
          y: -9,
          pitch: 7,
          lookY: 0.9,
          mouth: 0.55,
          grin: 0.9,
        },
      ],
      [1.7, 0.35, { tall: 1.08, smile: 1, blush: 1, grin: 1.2, mouth: 0.3 }],
      [3.2, 0.4, { grin: 0.9, blush: 0.85 }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.74, 0.4, 10) + hop(t, 1.9, 0.26, 5) + hop(t, 2.2, 0.26, 4);
      sniff(p, t, 3, 4.8, 3.4);
    },
  },
  // A binky: up, a twist in the air, ears everywhere, and again the other way.
  joy: {
    seconds: 5.2,
    held: 1.02,
    blinks: [4.5],
    keys: [
      [0.2, 0.25, { grin: 0.9, blush: 0.9 }],
      [0.55, 0.2, { smile: 1, blush: 1, grin: 1.3, mouth: 0.6 }],
      [3, 0.4, { grin: 1.1, blush: 0.95, mouth: 0.1 }],
      [3.9, 0.4, { grin: 0.9, blush: 0.8 }],
    ],
    moves: (t, p) => {
      binky(p, t, 0.75, 0.56, 30, 1);
      binky(p, t, 1.6, 0.56, 32, -1);
      p.y += hop(t, 2.45, 0.3, 9);
      sniff(p, t, 3.1, 5, 4.4);
    },
  },
  // Chin up, ears thrown back, very pleased; one ear comes round to hear what you say about it.
  proud: {
    seconds: 6,
    held: 3,
    blinks: [],
    keys: [
      [
        0.3,
        0.55,
        { pitch: 14, y: -4, earL: 34, earR: 34, lidL: 1, lidR: 1, grin: 1, puff: 0.7, blush: 0.9 },
      ],
      [
        2.4,
        0.3,
        {
          pitch: 14,
          y: -4,
          earL: 34,
          earR: 4,
          turnR: 40,
          lidL: 1,
          lidR: 0,
          lookX: 0.5,
          grin: 1,
          puff: 0.7,
          blush: 0.9,
        },
      ],
      [
        3.8,
        0.3,
        { pitch: 14, y: -4, earL: 34, earR: 34, lidL: 1, lidR: 1, grin: 1.2, puff: 0.7, blush: 1 },
      ],
      [5.1, 0.5, { grin: 0.8, blush: 0.8 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 1, 2.2, 2, 0.7);
      sniff(p, t, 4, 5, 2, 0.7);
    },
  },
  // Both ears flop over its brow. It shakes them off, and up they go again: one, and then the other.
  again: {
    seconds: 5.4,
    held: 2.85,
    blinks: [],
    keys: [
      [
        0.2,
        0.55,
        {
          foldL: 1,
          foldR: 1,
          y: 6,
          pitch: -7,
          grin: -0.5,
          lidL: 0.16,
          lidR: 0.16,
          lean: 3.4,
          eyes: 1.06,
          well: 0.5,
        },
        "io",
      ],
      [1.6, 0.3, { foldL: 0.5, foldR: 0.5, earL: 26, earR: 26, lidL: 1, lidR: 1 }],
      // one ear is up and ready; the other needs a moment more
      [
        2.4,
        0.26,
        {
          tall: 1.1,
          earL: -4,
          earR: 16,
          foldR: 0.62,
          roll: -7,
          y: 1,
          size: 1.05,
          lidL: 0.14,
          lean: -0.7,
          grin: 1.1,
          blush: 0.8,
        },
      ],
      [
        3.15,
        0.2,
        {
          tall: 1.14,
          earL: -5,
          earR: -5,
          y: 1,
          size: 1.05,
          lidL: 0.14,
          lidR: 0.14,
          lean: -0.7,
          grin: 1.1,
          blush: 0.8,
        },
      ],
      [4.3, 0.4, { grin: 0.8 }],
    ],
    moves: (t, p) => {
      p.roll += 15 * span(t, 1.6, 2.4, 0.15) * wave(t, 5);
      p.y += hop(t, 3.2, 0.24, 6) + hop(t, 3.5, 0.24, 6);
      sniff(p, t, 4, 5.3, 3.6);
    },
  },
  // It puts one ear down over toward you like an arm, and nudges, softly, twice.
  okay: {
    seconds: 6.4,
    held: 1.8,
    blinks: [],
    slow: [2.2],
    keys: [
      [
        0.3,
        0.7,
        {
          roll: 13,
          x: 3,
          y: 2,
          earR: 42,
          foldR: 0.35,
          earL: 6,
          grin: 0.7,
          lookX: 0.3,
          blush: 0.85,
          eyes: 1.05,
        },
        "io",
      ],
      [5.2, 0.6, { roll: 5, grin: 0.8, blush: 0.8, earR: 14 }, "io"],
    ],
    moves: (t, p) => {
      const k = span(t, 3.3, 5, 0.25) * (0.5 - 0.5 * Math.cos((t - 3.3) * Math.PI * 2 * 1.15));
      p.y -= 4 * k;
      p.pitch += 6 * k;
      p.x += 2 * k;
      sniff(p, t, 0.9, 5.8, 1.8, 0.6);
    },
  },
  // It stands bolt upright, all ears and teeth, and then has to look twice.
  amazed: {
    seconds: 5.8,
    held: 1,
    blinks: [2.35, 2.6],
    keys: [
      [0.15, 0.16, { foldL: 0.35, foldR: 0.35, y: 4, sy: 0.93 }, "out"],
      [
        0.36,
        0.22,
        { tall: 1.3, earL: 7, earR: 7, eyes: 1.26, mouth: 0.85, grin: 0, y: -6, sy: 1.05, nose: 1 },
      ],
      [2.7, 0.35, { size: 1.12, y: 3, tall: 1.12, eyes: 1.2, mouth: 0.4, grin: 0.8, pitch: -5 }],
      [4.2, 0.4, { grin: 1.1, blush: 1, mouth: 0.2, tall: 1.04 }],
    ],
    moves: (t, p) => {
      const k = span(t, 0.7, 2.2, 0.2);
      p.earL += 3 * k * wave(t, 7);
      p.earR -= 3 * k * wave(t, 7);
      sniff(p, t, 2.9, 5.6, 5);
    },
  },
  // Small and round, ears flat along its back, and those eyes.
  hopeful: {
    seconds: 6.2,
    held: 2,
    blinks: [2.8],
    keys: [
      [
        0.3,
        0.7,
        { size: 0.93, y: 5, pitch: -8, earL: 54, earR: 54, lookY: 0.9, eyes: 1.22, grin: 0.1 },
        "io",
      ],
      [
        2,
        0.4,
        {
          size: 0.95,
          y: 4,
          pitch: -8,
          roll: 8,
          earL: 54,
          earR: 22,
          foldR: 0.4,
          lookY: 0.9,
          eyes: 1.26,
          grin: 0.5,
          blush: 0.9,
        },
        "io",
      ],
      [
        4.3,
        0.5,
        {
          size: 0.98,
          y: 1,
          pitch: -5,
          earL: 12,
          earR: 12,
          lookY: 0.8,
          eyes: 1.2,
          grin: 0.8,
          blush: 1,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.9, 5.9, 4.4, 0.8);
    },
  },
  // Not okay, and it is sorry for it: its ears slide down its back, and it shakes its head, slowly, no.
  stern: {
    seconds: 6,
    held: 1.25,
    blinks: [5],
    slow: [2.9],
    keys: [
      [
        0.3,
        0.7,
        {
          earL: 60,
          earR: 60,
          foldL: 0.2,
          foldR: 0.2,
          lidL: 0.14,
          lidR: 0.14,
          lean: 3.6,
          eyes: 1.12,
          well: 1,
          grin: -0.55,
          pitch: -5,
          y: 3,
          lookY: 0.3,
        },
        "io",
      ],
      [
        4.3,
        0.6,
        { earL: 24, earR: 10, eyes: 1.08, well: 0.6, grin: 0.35, roll: 6, blush: 0.75 },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = span(t, 1.4, 2.95, 0.3);
      p.yaw += 13 * k * wave(t - 1.4, 1.1);
      p.earL += 6 * k * wave(t - 1.55, 1.1);
      p.earR -= 6 * k * wave(t - 1.55, 1.1);
      p.nose += 0.7 * span(t, 3.4, 4.1, 0.25);
    },
  },
  // Its ears cross over each other, come apart, and one of them points the wrong way.
  confused: {
    seconds: 6.2,
    held: 1.3,
    blinks: [2.3],
    keys: [
      [0.3, 0.45, { earL: -34, earR: -34, roll: -9, grin: -0.4, lookX: -0.4, lookY: 0.5 }],
      [
        2,
        0.45,
        {
          earL: 30,
          foldL: 0.9,
          earR: -8,
          turnR: 80,
          roll: 13,
          grin: -0.5,
          lookX: 0.6,
          lookY: 0.6,
          lidL: 0.25,
        },
      ],
      [
        3.5,
        0.45,
        {
          earR: 30,
          foldR: 0.9,
          earL: -8,
          turnL: 80,
          roll: -13,
          grin: -0.5,
          lookX: -0.6,
          lookY: 0.6,
          lidR: 0.25,
        },
      ],
      [4.9, 0.4, { grin: 0.6, blush: 0.9 }],
    ],
    moves: (t, p) => {
      p.earL += 5 * span(t, 0.8, 1.9, 0.2) * wave(t, 1.8);
      p.earR -= 5 * span(t, 0.8, 1.9, 0.2) * wave(t, 1.8);
      sniff(p, t, 0.8, 4.6, 2.4, 0.7);
    },
  },
  // Its ears slide down, it nods, and then over it goes on its side, all at once, as rabbits do.
  sleepy: {
    seconds: 8,
    held: 4.2,
    blinks: [],
    keys: [
      [0.3, 0.9, { earL: 40, earR: 34, lidL: 0.55, lidR: 0.55, y: 2, grin: 0.2 }, "io"],
      [1.6, 0.5, { earL: 60, earR: 54, lidL: 0.9, lidR: 0.9, y: 5, pitch: -8, grin: 0.2 }, "io"],
      [2.3, 0.3, { earL: 44, earR: 40, lidL: 0.45, lidR: 0.45, y: 2, grin: 0.2 }, "io"],
      [
        3,
        0.42,
        {
          roll: 40,
          x: -3,
          y: 3,
          size: 0.92,
          tall: 0.8,
          earL: 58,
          earR: 50,
          foldL: 0.3,
          foldR: 0.62,
          lidL: 1,
          lidR: 1,
          grin: 0.6,
          blush: 0.8,
        },
      ],
    ],
    moves: (t, p) => {
      const k = ramp(3.6, 4.2, t) * (1 - ramp(7.4, 8, t)),
        b = Math.sin((t - 3.6) * 1.9);
      p.puff += 0.4 * k * (0.5 + 0.5 * b);
      p.sy += 0.02 * k * b;
      sniff(p, t, 4.8, 5.4, 4, 0.7);
    },
  },
};

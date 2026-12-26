// The wolf's feelings, on the same sixteen moments as Karman's, each in a wolf's own way: with a nose that follows things to their
// end, legs that would rather be running, and a voice that is only for good news. It never stays far from its friends: when a
// day goes badly it puts its chin on your shoulder.
import type { Act, Feeling } from "./kinds";
import { hop, ramp, span, wave } from "./play";
import type { WolfPose as Pose } from "./wolf";

const ears = (out: number, t = 6) => ({ earL: out, earR: out, turnL: t, turnR: t });
const lids = (v: number) => ({ lidL: v, lidR: v });
/** Its tail is wagging, and it has no say in the rest of it. */
const wagging = (p: Pose, t: number, a: number, b: number, k = 1) => {
  const v = k * span(t, a, b, 0.25),
    w = wave(t - a, 2.7);
  p.roll += 5 * v * w;
  p.x += 3.4 * v * w;
  p.yaw += 6 * v * w;
};
/** It is running: `f` strides a second, and its mane goes back with each. */
const running = (p: Pose, t: number, a: number, b: number, f: number, k = 1) => {
  const v = k * span(t, a, b, 0.3),
    s = Math.abs(Math.sin(Math.PI * (t - a) * f));
  p.y -= 9 * v * s;
  p.pitch += 5 * v * Math.cos(Math.PI * 2 * (t - a) * f);
  p.ruff += 0.4 * v * s;
  p.roll += 2 * v * Math.sin(Math.PI * (t - a) * f);
};
/** Short breaths through its nose. */
const sniff = (p: Pose, t: number, a: number, b: number) => {
  const v = span(t, a, b, 0.12),
    s = Math.max(0, wave(t - a, 3.2));
  p.nose += 1.3 * v * s;
  p.pitch += 1.4 * v * s;
};
/** It pants: tongue out, and in good spirits. */
const pant = (p: Pose, t: number, a: number, b: number) => {
  const v = span(t, a, b, 0.3),
    s = wave(t - a, 3.4);
  p.tongue += v * (0.85 + 0.12 * s);
  p.mouth += v * (0.5 + 0.09 * s);
  p.y += 0.7 * v * s;
};

export const WOLF_ACTS: Record<Feeling, Act<Pose>> = {
  // You are back! Its ears go down for you, and everything behind them wags.
  glad: {
    seconds: 5.2,
    held: 2.7,
    blinks: [],
    keys: [
      [0.2, 0.2, { ...ears(6, 0), y: -5, eyes: 1.08, mouth: 0.2 }, "out"],
      [0.8, 0.35, { ...ears(38, 30), smile: 1, grin: 1.5, blush: 0.9, y: 0 }],
      [4.2, 0.4, { grin: 1.4, blush: 0.7 }],
    ],
    moves: (t, p) => {
      wagging(p, t, 0.8, 4.2);
      pant(p, t, 1, 4.6);
    },
  },
  // There is something in the air. It takes it in, left, then right, and then it knows where.
  curious: {
    seconds: 6,
    held: 4.3,
    blinks: [3.4],
    keys: [
      [0.3, 0.5, { pitch: 13, yaw: -16, ...lids(1), ...ears(10, 0), grin: 0.9 }, "io"],
      [1.6, 0.6, { pitch: 13, yaw: 15, ...lids(1), ...ears(10, 0), grin: 0.9 }, "io"],
      [
        2.9,
        0.3,
        { yaw: 17, roll: 9, pitch: 1, eyes: 1.1, pupil: 1, ...ears(4, -8), grin: 1, size: 1.04 },
        "io",
      ],
      [4.9, 0.5, { grin: 1.2, blush: 0.6 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.6, 1.5);
      sniff(p, t, 2.1, 2.85);
      p.nose += 0.8 * span(t, 3.4, 4.6, 0.2) * Math.max(0, wave(t, 2.4));
    },
  },
  // It picks up the thought like a track: nose down, along it, lost it, back, and there it goes on.
  thinking: {
    seconds: 7,
    held: 1.5,
    blinks: [3.55],
    keys: [
      [
        0.3,
        0.55,
        { pitch: -13, y: 6, yaw: -20, lookX: -0.5, lookY: -0.6, ...ears(24, 14), grin: 0.4 },
        "io",
      ],
      [
        1.4,
        1.5,
        { pitch: -13, y: 6, yaw: 17, lookX: 0.5, lookY: -0.6, ...ears(24, 14), grin: 0.4 },
        "io",
      ],
      [
        3.2,
        0.4,
        { pitch: 4, y: 0, yaw: 8, roll: 5, lookY: 0.8, lookX: 0.4, ...ears(12, 0), grin: 0.2 },
        "io",
      ],
      [4.3, 0.7, { pitch: -12, y: 6, yaw: -6, lookY: -0.6, ...ears(20, 8), grin: 0.7 }, "io"],
      [5.7, 0.35, { eyes: 1.08, pupil: 1, grin: 1.3, blush: 0.6, ...ears(6, 0), y: -3 }],
    ],
    moves: (t, p) => {
      sniff(p, t, 0.8, 3);
      sniff(p, t, 4.7, 5.6);
    },
  },
  // A steady trot, with its head level and its eyes on the far end. It can do this all day.
  focused: {
    seconds: 6,
    held: 2.4,
    blinks: [4.9],
    keys: [
      [
        0.3,
        0.6,
        {
          y: 3,
          pitch: -5,
          size: 1.04,
          ...ears(4, -8),
          pupil: 0.65,
          low: 0.1,
          lean: 0.4,
          grin: 0.7,
        },
        "io",
      ],
      [5, 0.5, { grin: 1.2, blush: 0.5 }],
    ],
    moves: (t, p) => {
      const v = span(t, 0.7, 5, 0.5),
        s = Math.sin(Math.PI * 2 * 1.7 * (t - 0.7));
      p.y -= 2.4 * v * Math.abs(s);
      p.roll += 1.6 * v * Math.sin(Math.PI * 1.7 * (t - 0.7));
      p.wind -= 0.9 * v;
      p.ruff += 0.12 * v * Math.abs(s);
    },
  },
  // It sits on its hill, and the wind goes through its mane.
  calm: {
    seconds: 8,
    held: 3.4,
    blinks: [],
    slow: [7],
    keys: [
      [
        0.3,
        1,
        { ...lids(1), pitch: 6, y: 0, yaw: -7, ...ears(18, 12), grin: 1.2, blush: 0.5, ruff: 0.3 },
        "io",
      ],
      [6.2, 0.8, { grin: 1.1 }, "io"],
    ],
    moves: (t, p) => {
      const v = span(t, 0.9, 6.4, 0.7);
      p.wind += v * (0.7 + 0.5 * wave(t, 0.55) + 0.18 * wave(t, 1.7));
      p.y -= 1.4 * v * wave(t - 0.9, 0.25);
      p.earL += 4 * v * wave(t, 0.55);
      p.earR += 4 * v * wave(t, 0.55);
    },
  },
  // All the way down in front, the longest yawn there is, and a shake that starts at the nose.
  stretch: {
    seconds: 6,
    held: 1.8,
    blinks: [],
    keys: [
      [
        0.3,
        0.6,
        { y: 11, pitch: 9, sx: 1.05, sy: 0.93, ...lids(1), ...ears(42, 32), grin: 1 },
        "io",
      ],
      [
        1.3,
        0.5,
        {
          y: 1,
          pitch: 17,
          sx: 0.98,
          sy: 1.04,
          ...lids(1),
          mouth: 1,
          tongue: 0.55,
          ...ears(46, 38),
          grin: 0.9,
        },
        "io",
      ],
      [2.9, 0.3, { lean: 1, eyes: 1.04, grin: 1.2, ...ears(18, 10) }, "io"],
      [3.4, 0.2, { ...lids(1), grin: 1, ...ears(34, 24), ruff: 0.5 }, "io"],
      [4.5, 0.35, { grin: 1.4, blush: 0.6 }],
    ],
    moves: (t, p) => {
      const s = span(t, 3.45, 4.5, 0.15);
      p.roll += 12 * s * wave(t - 3.45, 4.2);
      p.wag += 0.9 * s * wave(t - 3.35, 4.2);
      pant(p, t, 4.8, 5.7);
    },
  },
  // One ear up. The other ear up. Then a small wuff, before it can help it.
  idea: {
    seconds: 5.2,
    held: 2.1,
    blinks: [4.4],
    keys: [
      [0.2, 0.3, { ...ears(34, 24), pitch: -4, y: 3, grin: 0.4 }, "io"],
      [
        0.75,
        0.14,
        { earL: 3, turnL: -8, earR: 34, turnR: 24, pitch: -2, y: 2, eyes: 1.08, grin: 0.4 },
        "out",
      ],
      [1.15, 0.14, { ...ears(3, -8), pitch: 4, y: -5, eyes: 1.18, pupil: 1, grin: 0.8 }, "out"],
      [
        1.75,
        0.3,
        {
          ...ears(4, -4),
          pitch: 6,
          y: -6,
          eyes: 1.14,
          pupil: 1,
          grin: 1.6,
          blush: 0.8,
          ruff: 0.3,
          mouth: 0.25,
        },
      ],
      [3.5, 0.4, { smile: 1, grin: 1.5, blush: 0.8 }],
    ],
    moves: (t, p) => {
      for (const a of [1.75, 2.3]) {
        const v = span(t, a, a + 0.26, 0.1);
        p.mouth += 0.55 * v;
        p.pitch += 7 * v;
        p.y += hop(t, a, 0.32, 6);
      }
      wagging(p, t, 2.7, 4.3, 0.6);
    },
  },
  // Downhill, flat out, with the tongue somewhere behind it. Ten times, and it would go again.
  joy: {
    seconds: 5.8,
    held: 1.35,
    blinks: [],
    keys: [
      [0.2, 0.25, { ...ears(40, 28), eyes: 1.06, grin: 1.6, blush: 0.9, y: 0 }],
      [3.5, 0.35, { smile: 1, grin: 1.6, blush: 1, ...ears(24, 16) }],
      [5, 0.4, { grin: 1.3, blush: 0.7 }],
    ],
    moves: (t, p) => {
      running(p, t, 0.35, 3.5, 2.3, 1.3);
      const v = span(t, 0.4, 3.4, 0.4);
      p.x += 9 * v * wave(t - 0.4, 0.62);
      p.yaw += 18 * v * Math.cos(Math.PI * 2 * 0.62 * (t - 0.4));
      p.wind -= v * Math.cos(Math.PI * 2 * 0.62 * (t - 0.4));
      pant(p, t, 0.6, 5.2);
      wagging(p, t, 3.6, 5, 0.8);
    },
  },
  // It has to be told to everyone. Then it listens for who heard.
  proud: {
    seconds: 7,
    held: 2.2,
    blinks: [5.6],
    keys: [
      [0.3, 0.5, { y: 3, pitch: -7, ...lids(1), ...ears(26, 14), ruff: 0.3, grin: 1 }, "io"],
      [
        0.95,
        0.7,
        {
          y: -3,
          pitch: 25,
          ...lids(1),
          mouth: 0.95,
          howl: 1,
          ...ears(44, 24),
          ruff: 0.7,
          blush: 0.6,
        },
        "io",
      ],
      [
        4,
        0.5,
        { yaw: 14, roll: 6, eyes: 1.08, pupil: 1, ...ears(4, -10), grin: 1.2, blush: 0.7 },
        "io",
      ],
      [5.3, 0.4, { smile: 1, grin: 1.6, blush: 0.9, y: -3 }],
    ],
    moves: (t, p) => {
      const v = span(t, 1.6, 3.9, 0.4);
      p.roll += 4 * v * wave(t - 1.6, 0.45);
      p.y += 0.6 * v * wave(t, 6);
      p.mouth += 0.08 * v * wave(t, 6);
    },
  },
  // Head over paws. It shakes it off, looks at the hill, and starts to trot.
  again: {
    seconds: 6,
    held: 4.1,
    blinks: [],
    slow: [2.35],
    keys: [
      [
        0.2,
        0.25,
        {
          y: 10,
          pitch: -10,
          roll: -9,
          ...ears(46, 34),
          grin: -0.3,
          lean: 2,
          eyes: 1.06,
          well: 0.3,
        },
        "out",
      ],
      [1.1, 0.2, { y: 4, ...lids(1), ...ears(34, 20), ruff: 0.5, grin: 0.6 }, "io"],
      [2, 0.4, { y: 1, pitch: 3, lookY: 0.8, ...ears(8, 0), grin: 0.6, pupil: 1 }, "io"],
      [
        3,
        0.5,
        {
          y: 2,
          pitch: -3,
          ...ears(5, -6),
          grin: 1.3,
          blush: 0.7,
          pupil: 0.9,
          eyes: 1.06,
          size: 1.03,
        },
        "io",
      ],
      [5.1, 0.4, { grin: 1.4, blush: 0.7 }],
    ],
    moves: (t, p) => {
      const s = span(t, 1.15, 1.95, 0.12);
      p.roll += 11 * s * wave(t - 1.15, 4.2);
      running(p, t, 3.2, 5.1, 1.9, 0.75);
      pant(p, t, 4, 5.6);
    },
  },
  // Its chin on your shoulder, as heavy as it is. It is not going anywhere.
  okay: {
    seconds: 7,
    held: 3.2,
    blinks: [],
    slow: [5.6],
    keys: [
      [
        0.3,
        0.7,
        {
          size: 1.05,
          y: 3,
          ...ears(28, 18),
          eyes: 1.06,
          pupil: 1,
          blush: 0.6,
          lean: 1.2,
          grin: 0.8,
        },
        "io",
      ],
      [
        1.4,
        0.8,
        {
          size: 1.05,
          x: 3,
          y: 4,
          roll: 13,
          yaw: -11,
          pitch: 4,
          ...lids(1),
          ...ears(36, 26),
          grin: 1.1,
          blush: 0.9,
        },
        "io",
      ],
      [
        4.7,
        0.6,
        {
          size: 1.04,
          y: 1,
          ...ears(26, 16),
          grin: 1.3,
          blush: 0.8,
          pupil: 1,
          eyes: 1.05,
          lean: 0.8,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const v = span(t, 2.2, 4.7, 0.5);
      p.y += 1.5 * v * (1 - Math.cos((t - 2.2) * 2.2)) * 0.5;
      wagging(p, t, 5, 6.3, 0.35);
    },
  },
  // A step back, all its fur up, and then the nose, an inch at a time.
  amazed: {
    seconds: 6,
    held: 0.8,
    blinks: [1.9],
    keys: [
      [
        0.15,
        0.18,
        {
          y: -8,
          pitch: 8,
          size: 0.97,
          ...ears(2, -10),
          eyes: 1.26,
          pupil: 1,
          mouth: 0.5,
          howl: 0.9,
          ruff: 1,
        },
        "out",
      ],
      [
        1.7,
        1.1,
        {
          y: 3,
          pitch: -5,
          size: 1.09,
          yaw: 7,
          ...ears(6, -8),
          eyes: 1.2,
          pupil: 1,
          ruff: 0.35,
          grin: 0.8,
        },
        "io",
      ],
      [3.9, 0.4, { smile: 0, eyes: 1.12, pupil: 1, grin: 1.6, blush: 0.9, y: -3, ...ears(12, 0) }],
    ],
    moves: (t, p) => {
      p.y += hop(t, 0.18, 0.4, 6);
      sniff(p, t, 2.5, 3.8);
      wagging(p, t, 3.9, 5.2, 0.8);
      pant(p, t, 4, 5.3);
    },
  },
  // Flat on its front, chin down, looking up at you, with ears that ask one after the other.
  hopeful: {
    seconds: 6.4,
    held: 1.5,
    blinks: [],
    slow: [3.4],
    keys: [
      [
        0.3,
        0.7,
        {
          y: 10,
          size: 0.98,
          pitch: -11,
          lookY: 1,
          eyes: 1.2,
          pupil: 1,
          ...ears(24, 12),
          grin: 0.5,
          lean: 1.5,
          blush: 0.6,
        },
        "io",
      ],
      [4.3, 0.35, { y: 0, lookY: 0.5, eyes: 1.16, pupil: 1, ...ears(6, 0), grin: 1.5, blush: 0.9 }],
    ],
    moves: (t, p) => {
      const v = span(t, 1.1, 4.2, 0.3);
      p.earL -= 16 * v * Math.max(0, wave(t - 1.1, 0.75));
      p.earR -= 16 * v * Math.max(0, -wave(t - 1.1, 0.75));
      p.roll += 4 * v * wave(t - 1.1, 0.75);
      wagging(p, t, 4.4, 5.8, 0.8);
    },
  },
  // Not okay, and it feels it with you: ears down, eyes full, and its nose under your hand until you look up.
  stern: {
    seconds: 6.6,
    held: 1.4,
    blinks: [],
    slow: [2.3],
    keys: [
      [
        0.3,
        0.8,
        {
          y: 6,
          pitch: -8,
          ...ears(48, 34),
          lean: 3,
          ...lids(0.08),
          eyes: 1.14,
          pupil: 1,
          well: 1,
          grin: -0.5,
          lookY: 0.7,
        },
        "io",
      ],
      [
        3.1,
        0.5,
        {
          y: 4,
          x: -4,
          roll: 9,
          yaw: 8,
          size: 1.06,
          pitch: 2,
          ...ears(36, 24),
          lean: 2.4,
          eyes: 1.12,
          pupil: 1,
          well: 0.8,
          grin: 0.3,
          blush: 0.6,
        },
        "io",
      ],
      [
        5,
        0.6,
        { ...ears(24, 12), well: 0.4, grin: 0.9, blush: 0.7, pupil: 1, eyes: 1.06, lean: 1 },
        "io",
      ],
    ],
    moves: (t, p) => {
      for (const a of [3.6, 4.2]) {
        const v = span(t, a, a + 0.44, 0.18);
        p.pitch += 7 * v;
        p.y -= 4 * v;
      }
    },
  },
  // Its head goes over to one side. That did not help. The other side.
  confused: {
    seconds: 6,
    held: 1.1,
    blinks: [2, 3.9],
    keys: [
      [0.3, 0.3, { roll: -19, ...ears(5, -6), eyes: 1.1, pupil: 1, grin: 0.4, x: 3 }],
      [2.2, 0.3, { roll: 21, ...ears(5, -6), eyes: 1.12, pupil: 1, grin: 0.4, x: -3 }],
      [4.2, 0.35, { mouth: 0.25, grin: 1.3, blush: 0.7, ...ears(22, 14) }],
    ],
    moves: (t, p) => {
      p.earR += 26 * span(t, 1, 1.5, 0.14);
      p.earL += 26 * span(t, 2.9, 3.4, 0.14);
      wagging(p, t, 4.3, 5.4, 0.4);
    },
  },
  // It curls up with its nose in its tail. Its paws are still running.
  sleepy: {
    seconds: 8.6,
    held: 5.4,
    blinks: [],
    keys: [
      [0.3, 0.8, { ...lids(0.5), lean: 0.8, y: 3, ...ears(26, 18), grin: 0.7 }, "io"],
      [
        1.4,
        0.45,
        { ...lids(1), pitch: 15, y: 0, mouth: 0.95, tongue: 0.5, ...ears(42, 34), grin: 0.8 },
        "io",
      ],
      [2.8, 0.9, { ...lids(1), yaw: 14, y: 5, pitch: -4, ...ears(30, 20), grin: 0.8 }, "io"],
      [
        3.9,
        0.9,
        {
          ...lids(1),
          yaw: -8,
          y: 8,
          pitch: -13,
          roll: -9,
          size: 0.96,
          ...ears(38, 28),
          grin: 1.1,
          blush: 0.5,
        },
        "io",
      ],
    ],
    moves: (t, p) => {
      const k = ramp(4.8, 5.3, t) * (1 - ramp(8, 8.6, t)),
        b = Math.sin((t - 4.8) * 1.9);
      p.y -= 1.5 * k * b;
      p.ruff += 0.14 * k * Math.max(0, b);
      const d = span(t, 6.2, 7.2, 0.2);
      p.x += 1.4 * d * wave(t, 4.6);
      p.nose += 0.7 * d * Math.max(0, wave(t, 2.3));
      p.earL -= 10 * d * Math.max(0, wave(t, 2.3));
    },
  },
};

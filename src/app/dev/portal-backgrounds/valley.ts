// Option C's valley, drawn in code: layers of hills from the far ridge to the near bank, each a
// smooth outline made from a few slow waves, so the picture is the same on every load.

export const VIEW = { w: 1600, h: 1000 };

export interface Ridge {
  /** The outline's middle height, as a share of the picture's height from the top. */
  base: number;
  /** How tall its hills are, in the picture's units. */
  amp: number;
  /** Fewer, wider hills when small. */
  freq: number;
  seed: number;
  /** Peaked (mountains) or rounded (hills). */
  peaked: boolean;
}

export const RIDGES: Ridge[] = [
  { base: 0.42, amp: 150, freq: 1.6, seed: 1, peaked: true },
  { base: 0.5, amp: 95, freq: 2.2, seed: 2, peaked: true },
  { base: 0.58, amp: 60, freq: 1.4, seed: 3, peaked: false },
  { base: 0.66, amp: 45, freq: 2.6, seed: 4, peaked: false },
  { base: 0.8, amp: 55, freq: 1.1, seed: 5, peaked: false },
];

/** Where the lake lies: between the fourth ridge's foot and the near bank. */
export const LAKE = { top: 0.705, bottom: 0.79 };

const wave = (x: number, r: Ridge) => {
  const t = (x / VIEW.w) * Math.PI * 2 * r.freq;
  const a = Math.sin(t + r.seed * 1.7);
  const b = Math.sin(t * 2.3 + r.seed * 0.9) * 0.45;
  const c = Math.sin(t * 5.1 + r.seed * 2.3) * 0.12;
  const s = (a + b + c) / 1.57;
  // a peaked ridge folds its waves upward into points; a hill keeps them round
  return r.peaked ? 1 - Math.abs(s) * 1.6 : s;
};

/** The ridge's outline, closed along the bottom of the picture, as an SVG path. */
export function ridgePath(r: Ridge, step = 16): string {
  const pts: string[] = [];
  for (let x = 0; x <= VIEW.w; x += step) {
    const y = r.base * VIEW.h - wave(x, r) * r.amp;
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M0,${VIEW.h} L${pts.join(" L")} L${VIEW.w},${VIEW.h} Z`;
}

/** A few faint stars for the night sky, placed by a fixed sequence. Kept sparse: a night, not space. */
export function stars(count = 46): { x: number; y: number; r: number; o: number }[] {
  const out = [];
  let s = 7;
  const next = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = 0; i < count; i++)
    out.push({
      x: next() * VIEW.w,
      y: next() * VIEW.h * 0.34,
      r: 0.8 + next() * 1.3,
      o: 0.25 + next() * 0.45,
    });
  return out;
}

export interface Palette {
  sky: [string, string, string];
  /** Far to near. */
  ridges: string[];
  haze: string;
  lake: [string, string];
  /** The sun by day, the moon by night. */
  light: string;
  lightAt: [number, number];
}

export const DAY: Palette = {
  sky: ["#8fb8dc", "#c9dcea", "#f1e6d2"],
  ridges: ["#9fb3c4", "#7f9aac", "#6f8f78", "#4f7356", "#2f5238"],
  haze: "#e9eef0",
  lake: ["#a9c6d8", "#7fa4b8"],
  light: "#fff6df",
  lightAt: [1180, 230],
};

export const NIGHT: Palette = {
  sky: ["#0b1530", "#17284a", "#2c3f63"],
  ridges: ["#27375a", "#1f2e4d", "#18263f", "#122033", "#0b1624"],
  haze: "#3a4d70",
  lake: ["#22365a", "#132238"],
  light: "#f3efe0",
  lightAt: [1180, 210],
};

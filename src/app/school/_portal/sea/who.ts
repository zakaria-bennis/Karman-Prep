// Who lives in the class's sea, and how deep it has to be for each to come (sea.ts moves them, life.ts draws them).
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function dice(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

type Kind = "minnow" | "clown" | "tang" | "butterfly" | "turtle" | "ray" | "jelly" | "whale";
/** least: the level (percent) of water it needs. lane: 0 the bed, 1 the surface. at: across its water, 0 to 1. */
export interface Animal {
  kind: Kind;
  least: number;
  size: number;
  lane: number;
  at: number;
  roam: number;
  pace: number;
  phase: number;
  beat: number;
  /** Pixels off its lane, so a school is a school in shallow water too. */ off?: number;
  far?: boolean;
  /** Where it goes once the whale is there, to leave it its room. */
  aside?: { lane: number; at: number; roam: number };
}
const school = (
  kind: Kind,
  n: number,
  least: number,
  size: number,
  lane: number,
  at: number,
  seed: number,
  wide: number,
  far = false
): Animal[] => {
  const r = dice(seed);
  return Array.from({ length: n }, (_, i) => ({
    kind,
    least,
    size: size * (0.84 + r() * 0.3),
    lane: lane + (i % 2 ? 0.09 : -0.09) + (r() - 0.5) * 0.1,
    at: at + (i / Math.max(1, n - 1) - 0.5) * wide,
    roam: kind === "tang" ? 0.13 : 0.2,
    pace: 0.24,
    phase: i * 0.1 + seed,
    beat: 11 + r() * 3,
    off: ((i % 3) - 1) * 9,
    far,
  }));
};
export const LIFE: Animal[] = [
  ...school("minnow", 9, 30, 24, 0.6, 0.64, 5, 0.26, true),
  {
    kind: "whale",
    least: 85,
    size: 430,
    lane: 0.1,
    at: 0.5,
    roam: 0.1,
    pace: 0.09,
    phase: 2.2,
    beat: 1,
    far: true,
  },
  {
    kind: "ray",
    least: 74,
    size: 176,
    lane: 0.42,
    at: 0.16,
    roam: 0.1,
    pace: 0.17,
    phase: 3.6,
    beat: 2.1,
  },
  {
    kind: "jelly",
    least: 63,
    size: 84,
    lane: 0.72,
    at: 0.9,
    roam: 0.03,
    pace: 0.3,
    phase: 1,
    beat: 2.3,
  },
  {
    kind: "jelly",
    least: 63,
    size: 58,
    lane: 0.5,
    at: 0.76,
    roam: 0.03,
    pace: 0.24,
    phase: 2.6,
    beat: 2.7,
  },
  {
    kind: "turtle",
    least: 52,
    size: 150,
    lane: 0.56,
    at: 0.36,
    roam: 0.24,
    pace: 0.2,
    phase: 0.6,
    beat: 2.2,
    aside: { lane: 0.94, at: 0.66, roam: 0.08 },
  },
  ...school("tang", 4, 40, 62, 0.3, 0.7, 7, 0.24),
  {
    kind: "butterfly",
    least: 34,
    size: 58,
    lane: 0.5,
    at: 0.14,
    roam: 0.1,
    pace: 0.33,
    phase: 4.1,
    beat: 7,
  },
  {
    kind: "butterfly",
    least: 34,
    size: 50,
    lane: 0.3,
    at: 0.22,
    roam: 0.1,
    pace: 0.33,
    phase: 4.35,
    beat: 7.6,
  },
  {
    kind: "clown",
    least: 22,
    size: 54,
    lane: 0.16,
    at: 0.88,
    roam: 0.08,
    pace: 0.5,
    phase: 0.4,
    beat: 9,
  },
  {
    kind: "clown",
    least: 22,
    size: 42,
    lane: 0.03,
    at: 0.8,
    roam: 0.05,
    pace: 0.55,
    phase: 1.9,
    beat: 10,
  },
  ...school("minnow", 9, 8, 30, 0.76, 0.42, 3, 0.2),
];

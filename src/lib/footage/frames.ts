// The filmed descent's frames: which set a screen gets, where each frame lives, and the order they download
// in. The frames are cut by scripts/dev/footage-build.sh into public/footage (sources and licences:
// public/footage/CREDITS.md).
import manifest from "../../../public/footage/manifest.json";

export type Mode = "dark" | "light";
export type Size = "desktop" | "phone";

/** How many frames each mode's film has. */
export const COUNTS: Record<Mode, number> = { dark: manifest.dark, light: manifest.light };

const BASE = "/footage";

/** A tall screen (a phone held upright; a tablet on its side is not) gets the upright 540x960 frames. */
export function sizeFor(width: number, height: number): Size {
  return height > width ? "phone" : "desktop";
}

export const frameUrl = (mode: Mode, size: Size, i: number) =>
  `${BASE}/${mode}-${size}/${String(i + 1).padStart(4, "0")}.webp`;

/** The frame at a point of the descent, from 0 (space, or the upper air) to 1 (the valley). */
export const frameAt = (mode: Mode, at: number) =>
  Math.round(Math.min(1, Math.max(0, at)) * (COUNTS[mode] - 1));

/** Download order: first, last, then every 16th, 8th, 4th, 2nd and the rest, so a fast scroll lands near a
 *  frame that is already in from the first seconds, and the gaps fill in behind. */
export function loadOrder(count: number): number[] {
  const seen = new Set<number>();
  const out: number[] = [];
  const add = (i: number) => {
    if (i >= 0 && i < count && !seen.has(i)) {
      seen.add(i);
      out.push(i);
    }
  };
  add(0);
  add(count - 1);
  for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < count; i += step) add(i);
  return out;
}

/** The four moments a visitor sees when motion is reduced: space (or the upper air), the sea of cloud,
 *  inside the cloud, the valley. As fractions of the descent. */
export const STILLS: Record<Mode, number[]> = {
  dark: [0.03, 0.5, 0.7, 1],
  light: [0.08, 0.25, 0.5, 1],
};

/** The nearest frame to `want` that has arrived, looking back first (the camera only ever came from there). */
export function nearestLoaded(loaded: (unknown | undefined)[], want: number): number {
  for (let d = 0; d < loaded.length; d++) {
    if (loaded[want - d]) return want - d;
    if (loaded[want + d]) return want + d;
  }
  return -1;
}

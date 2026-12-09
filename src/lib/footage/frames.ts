// The filmed descent's frames: which set a screen gets, where each frame lives, and the order they download
// in. The frames are cut by scripts/dev/footage-build.sh into public/footage (sources and licences:
// public/footage/CREDITS.md).
import manifest from "../../../public/footage/manifest.json";

export type Mode = "dark" | "light";
export type Size = "desktop" | "phone";

/** How many frames each mode's film has. */
export const COUNTS: Record<Mode, number> = { dark: manifest.dark, light: manifest.light };

const BASE = "/footage";

/** Each set's frame size, in pixels. */
export const SIZE: Record<Size, { width: number; height: number }> = {
  desktop: { width: manifest.width.desktop, height: manifest.height.desktop },
  phone: { width: manifest.width.phone, height: manifest.height.phone },
};

/** Narrower than this, an upright screen is a phone. */
export const PHONE_MAX = 700;

/** A phone held upright gets the upright 540x960 frames. A tablet, upright or not, and a computer get the
 *  wide 1280x720 ones, cropped to cover: stretching the phone frames to a tablet's width blurs them. */
export function sizeFor(width: number, height: number): Size {
  return height > width && width < PHONE_MAX ? "phone" : "desktop";
}

export const frameUrl = (mode: Mode, size: Size, i: number) =>
  `${BASE}/${mode}-${size}/${String(i + 1).padStart(4, "0")}.webp`;

/** The dark portals' resting picture: the valley's last frame graded as night (scripts/dev/footage-night.mjs). */
export const nightUrl = (size: Size) => `${BASE}/night-${size}.webp`;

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

/** Where each film's sky turns bright behind the words, as a fraction of the descent: the dark film is
 *  black space until its camera tilts down to the sunlit cloud (measured on the frames' middle band,
 *  2026-12-09: brightness 16 to 44 of 255 before, 72 to 150 after). The light film is bright throughout. */
export const BRIGHT_FROM: Record<Mode, number> = { dark: 0.24, light: 0 };

/** The nearest frame to `want` that has arrived, looking back first (the camera only ever came from there). */
export function nearestLoaded(loaded: (unknown | undefined)[], want: number): number {
  for (let d = 0; d < loaded.length; d++) {
    if (loaded[want - d]) return want - d;
    if (loaded[want + d]) return want + d;
  }
  return -1;
}

/** How many frames either side of the camera stay decoded, ready to draw. */
export const WINDOW = 12;
/** Every this many frames, one stays decoded wherever the camera is, so a fast scroll always has one near. */
export const KEY_EVERY = 16;

/** Whether frame `i` stays decoded while the camera is at frame `at`: the ones near the camera, the key
 *  frames and the two ends. Every other frame keeps only its small downloaded file, and is decoded again
 *  when the camera comes near. Decoded, a frame is its full pixels (a desktop frame about 3.7 MB), so
 *  keeping all of them grew Chrome's graphics memory by over 400 MB across one scroll of the home page
 *  (measured 2026-12-09, PR 469 review). */
export function keep(i: number, at: number, count: number): boolean {
  return Math.abs(i - at) <= WINDOW || i % KEY_EVERY === 0 || i === count - 1;
}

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

/** Each cut of the film has its own folder, so frames a visitor cached from an older cut are never mixed in. */
export const frameUrl = (mode: Mode, size: Size, i: number) =>
  `${BASE}/${manifest.cut}/${mode}-${size}/${String(i + 1).padStart(4, "0")}.webp`;

/** The dark portals' resting picture: the valley's last frame graded as night (scripts/dev/footage-night.mjs). */
export const nightUrl = (size: Size) => `${BASE}/night-${size}.webp`;

/** The frame at a point of the descent, from 0 (space, or the upper air) to 1 (the valley). */
export const frameAt = (mode: Mode, at: number) =>
  Math.round(Math.min(1, Math.max(0, at)) * (COUNTS[mode] - 1));

/** The film coarse to fine: first, last, then every 16th, 8th, 4th, 2nd and the rest, so a fast scroll lands
 *  near a frame that is already in, and the gaps fill in behind (after the frames around the camera,
 *  nextFrame). */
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

/** How many frames ahead of the camera, the way it is moving, download before anything else, and how many
 *  behind it. At a steady scroll the camera passes about 24 frames a second, so 40 ahead is under two seconds:
 *  on a phone on LTE (about 4 Mbps) that many arrive in about one second. */
export const AHEAD = 40;
export const BEHIND = 8;

/** The next frame to download: the ones just ahead of the camera the way it is moving, nearest first, with
 *  the few just behind it in among them; then the rest of the film, coarse to fine (`order`, loadOrder).
 *  -1 when every frame has been asked for. */
export function nextFrame(
  asked: ArrayLike<number>,
  at: number,
  heading: 1 | -1,
  order: number[]
): number {
  const n = asked.length;
  for (let d = 0; d <= AHEAD; d++) {
    const i = at + heading * d;
    if (i >= 0 && i < n && !asked[i]) return i;
    const j = at - heading * d;
    if (d > 0 && d <= BEHIND && j >= 0 && j < n && !asked[j]) return j;
  }
  for (const i of order) if (!asked[i]) return i;
  return -1;
}

/** The four moments a visitor sees when motion is reduced: space (or the upper air), the sea of cloud,
 *  inside the cloud, the valley. As fractions of the descent. */
export const STILLS: Record<Mode, number[]> = {
  dark: [0.19, 0.5, 0.7, 1],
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

/** The frame to draw when the wanted one is not decoded yet: the nearest decoded frame on the way from the
 *  one on screen to the wanted one, or else the one on screen, held. Never a frame further off: jumping to
 *  a far key frame and back reads as a flicker, and holding reads as the film catching up. With nothing on
 *  screen yet, the nearest decoded frame. */
export function standIn(decoded: (unknown | undefined)[], want: number, shown: number): number {
  if (decoded[want]) return want;
  if (shown < 0 || !decoded[shown]) return nearestLoaded(decoded, want);
  const back = want > shown ? -1 : 1;
  for (let j = want + back; j !== shown; j += back) if (decoded[j]) return j;
  return shown;
}

/** The most frames one paint moves the film on by. When the wanted frame is further (it arrived late, or
 *  the scroll was quick), the film steps toward it this many frames a paint: about ten times the footage's
 *  own speed at 60 paints a second, read as quick motion rather than a cut (a 48-frame jump was one). */
export const STEP_MAX = 4;
export function stepToward(from: number, to: number, max = STEP_MAX): number {
  return Math.abs(to - from) <= max ? to : from + Math.sign(to - from) * max;
}
/** STEP_MAX is per sixtieth of a second: a device that paints less often moves the film as fast, in fewer,
 *  larger steps (a phone painting 8 times a second fell behind at 4 a paint). */
export const stepsFor = (ms: number) => Math.max(1, Math.round((STEP_MAX * ms) / (1000 / 60)));

/** The frame to draw this paint: on toward `want` by at most STEP_MAX frames while decoded frames lie that
 *  way; when none within reach is decoded, the best stand-in on the way to `want` (so the film never sticks
 *  on a frame with nothing decoded beside it). `jump` (a still, a first draw) goes straight to `want`. */
export function nextShown(
  decoded: (unknown | undefined)[],
  want: number,
  shown: number,
  jump = false,
  max = STEP_MAX
): number {
  if (jump || shown < 0 || !decoded[shown]) return standIn(decoded, want, shown);
  const aim = stepToward(shown, want, max);
  const i = standIn(decoded, aim, shown);
  return i === shown && aim !== want ? standIn(decoded, want, shown) : i;
}

/** How many frames stay decoded ahead of the camera, the way it is moving (a second of a quick scroll),
 *  and behind it. WINDOW is the larger of the two. */
export const AHEAD_KEEP = 20;
export const BEHIND_KEEP = 8;
export const WINDOW = AHEAD_KEEP;
/** Every this many frames (two seconds of film), one stays decoded wherever the camera is, so a fast scroll
 *  always has one near. */
export const KEY_EVERY = 48;

/** Whether frame `i` stays decoded while the camera is at frame `at`: the ones near the camera, the key
 *  frames and the two ends. Every other frame keeps only its small downloaded file, and is decoded again
 *  when the camera comes near. Decoded, a frame is its full pixels (a desktop frame about 3.7 MB), so
 *  keeping all of them grew Chrome's graphics memory by over 400 MB across one scroll of the home page
 *  (measured 2026-12-09, PR 469 review). */
export function keep(i: number, at: number, count: number, heading: 1 | -1 = 1): boolean {
  const d = (i - at) * heading;
  return (d >= -BEHIND_KEEP && d <= AHEAD_KEEP) || i % KEY_EVERY === 0 || i === count - 1;
}

/** The order to decode the frames near the camera in: the camera's own, then outwards, ahead first. */
export function decodeOrder(at: number, count: number, heading: 1 | -1): number[] {
  const out: number[] = [];
  for (let d = 0; d <= AHEAD_KEEP; d++) {
    const i = at + heading * d;
    if (i >= 0 && i < count) out.push(i);
    const j = at - heading * d;
    if (d > 0 && d <= BEHIND_KEEP && j >= 0 && j < count) out.push(j);
  }
  return out;
}

/** On the home page the film's first shot (space in dark, the upper air in light) runs by the end of the
 *  hero's second screen, then the rest of the descent spreads over the page. The first shot moves little
 *  frame to frame, so at an even pace the first screens sat on a near-still picture. The change of pace
 *  falls on the first join, inside the haze. The dark film starts part way down its tilt (from), with the
 *  Earth already filling the lower part of a phone screen and the headline on the black of space above it:
 *  the frames before are nearly all black (founder, 2026-12-09: the background "isn't popping"). The guided
 *  forms fly the whole film; only the home page starts later. Fractions of the scroll (page) and of the
 *  film (from, film). */
export const FIRST_SHOT: Record<Mode, { from: number; page: number; film: number }> = {
  dark: { from: 0.19, page: 0.14, film: 0.4 },
  light: { from: 0, page: 0.14, film: 0.385 },
};
export function homeFilmAt(mode: Mode, page: number): number {
  const { from: f, page: a, film: s } = FIRST_SHOT[mode];
  const p = Math.min(1, Math.max(0, page));
  return p <= a ? f + (p / a) * (s - f) : s + ((p - a) / (1 - a)) * (1 - s);
}

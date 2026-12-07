// The descent as a function of how far down the page the visitor has scrolled (p: 0 = top, 1 = bottom).
// Nothing moves by itself: the page's scroll is the only clock for the camera.
//
// The path, in the founder's words (2026-12-05): start in space (dark mode) or the upper atmosphere
// (light mode), "looking maybe at a 30° angle down and then swooping down, leveling out", into a valley
// with mountains around, at sunrise or sunset; "just make it look nice and fluid".
//
// So the tilt eases from 30° down to level along ONE smooth curve over the whole page (no sudden turn),
// and three scenes hand over to each other on the way: the Earth from orbit, the sea of cloud from
// above, and the valley. The hand-overs overlap, so it reads as one move.

/** The five moments the founder sees as stills. */
export const MOMENTS = { space: 0, air: 0.27, clouds: 0.43, turn: 0.62, valley: 0.97 } as const;
export type Moment = keyof typeof MOMENTS;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
/** slow in, slow out, with no corner anywhere (Perlin's smootherstep) */
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
/** settles gently: fast at first, long soft landing */
const settle = (t: number) => 1 - (1 - t) ** 3;

/** degrees the view looks down */
export const tiltAt = (p: number) => 30 * (1 - smoother(ramp(p, 0, 0.94)));

export type Scene = "orbit" | "sea" | "valley";

export interface LayerState {
  y: number;
  scale: number;
  opacity: number;
}

/** Where a layer of a scene sits at scroll p. `k` is its nearness, 0 = the sky, 1 = the nearest
 *  hills; `h` the screen height. Only transform and opacity ever change. */
export function layerAt(scene: Scene, k: number, p: number, h: number): LayerState {
  // looking down lifts what is below the horizon up the screen, the near more than the far
  const lift = 0.34 * h * (Math.tan((tiltAt(p) * Math.PI) / 180) / Math.tan(Math.PI / 6));
  if (scene === "orbit") {
    const fall = ramp(p, 0, 0.26);
    return {
      y: -(fall ** 1.3) * 0.42 * h,
      scale: 1 + 0.55 * fall * fall,
      opacity: 1 - smoother(ramp(p, 0.12, 0.25)),
    };
  }
  if (scene === "sea") {
    const near = ramp(p, 0.14, 0.47);
    return {
      y: 0.16 * h * (1 - near) - lift * 0.15,
      scale: 1 + 2.3 * near ** 2.2,
      opacity: smoother(ramp(p, 0.1, 0.22)) * (1 - ramp(p, 0.455, 0.475)),
    };
  }
  // the valley: as the camera comes down, the near hills rise up into place around it (the mountains
  // "around them as they get closer"), while the leveling tilt lets everything settle downward
  const down = 0.36 * h * (1 - settle(ramp(p, 0.44, 0.97)));
  return {
    y: -lift * (0.3 + 0.7 * k) + down * k ** 1.2,
    scale: 1 + 0.1 * k * (1 - smoother(ramp(p, 0.44, 0.97))),
    opacity: ramp(p, 0.44, 0.47),
  };
}

/** The inside of the cloud: peaks as the camera passes through the deck. */
export const fogAt = (p: number) => Math.exp(-(((p - 0.465) / 0.032) ** 2));

/** For subpages after the home page: the valley at rest, and scrolling moves only the nearest layers a
 *  little, so it is the same place but calm. */
export function pageLayerAt(k: number, p: number, h: number): LayerState {
  return { y: -0.04 * h * k * p, scale: 1, opacity: 1 };
}

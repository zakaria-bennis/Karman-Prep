// The layers of the descent, back to front, for each look. Each layer is one canvas the scroll slides;
// `k` is how near it is (0 = the sky, 1 = the nearest hills), which sets how far it moves. Dev only.
import type { Scene } from "./journey";
import type { Sky } from "./palettes";
import * as P from "./paint";

export interface Ctx {
  W: number;
  H: number;
  sky: Sky;
  dark: boolean;
  phone: boolean;
}

export interface Layer {
  scene: Scene;
  k: number;
  /** placement on the screen at rest, in css pixels */
  top: number;
  height: number;
  left?: number;
  width?: number;
  /** backing pixels per css pixel, before the device's own (capped) */
  res: number;
  paint: (g: CanvasRenderingContext2D, w: number, h: number) => void | Promise<void>;
  /** the small life the layer has, if any (a class in descent.css) */
  life?: string;
  /** painted before the page is shown, rather than when the browser is idle */
  first?: boolean;
}

/** Where the valley sits at rest, as fractions of the screen height. On a phone the words run lower, so
 *  the hills sit lower too. */
export function valleyLayout(phone: boolean) {
  return phone
    ? { tops: [0.58, 0.66, 0.74, 0.82], amps: [0.1, 0.1, 0.09, 0.08], hills: [0.84, 0.2], hz: 0.68 }
    : { tops: [0.46, 0.54, 0.62, 0.71], amps: [0.13, 0.12, 0.11, 0.1], hills: [0.7, 0.3], hz: 0.6 };
}

/** Where the edge of the Earth sits on the first screen, in pixels from the top. Looking 30° down puts
 *  it high, just under the menu bar, so the headline sits on the dark Earth and not on the bright line
 *  of air. */
export const limbY = ({ H, phone }: Pick<Ctx, "H" | "phone">) => H * (phone ? 0.095 : 0.11);

/** The view from orbit and the sea of cloud: the same in both looks' painted versions. */
export function upperLayers(c: Ctx): Layer[] {
  const { H, sky, dark } = c;
  return [
    {
      scene: "orbit",
      k: 0,
      top: 0,
      height: H * 1.5,
      res: 0.8,
      first: true,
      paint: (g, w, h) => P.paintOrbit(g, w, h, sky, dark, limbY(c) / h),
    },
    {
      scene: "sea",
      k: 0,
      top: -H * 0.1,
      height: H * 1.35,
      res: 0.7,
      paint: (g, w, h) => P.paintCloudSea(g, w, h, sky, h * 0.2, dark),
    },
  ];
}

export function paintedLayers(c: Ctx): Layer[] {
  const { W, H, sky, dark, phone } = c;
  const v = valleyLayout(phone);
  // each layer's canvas starts a little above its peaks and runs past the bottom of the screen far
  // enough to cover the lift while the view still looks down
  const below = (k: number) => H * (1 + 0.36 * (0.3 + 0.7 * k) + 0.02);
  const ridge = (i: number, vee: number): Layer => {
    const k = [0.15, 0.3, 0.5, 0.72][i];
    const top = (v.tops[i] - 0.04) * H;
    return {
      scene: "valley",
      k,
      top,
      height: below(k) - top,
      res: 1,
      paint: (g, w, h) => P.paintRidge(g, w, h, sky, i, 0.04 * H, v.amps[i] * H, vee),
    };
  };
  const mist = (i: number, k: number, seed: number): Layer => {
    const y = (v.tops[i] + v.amps[i] * 0.9) * H;
    return {
      scene: "valley",
      k,
      top: y - H * 0.05,
      height: H * 0.1,
      left: -W * 0.15,
      width: W * 1.3,
      res: 0.5,
      life: "ds-mist",
      paint: (g, w, h) => P.paintMist(g, w, h, sky, seed, dark),
    };
  };
  const floorTop = (v.tops[2] + v.amps[2]) * H;
  const floorK = 0.6;
  const floorCanvasTop = floorTop - H * 0.01;
  const glints = (seed: number, life: string): Layer => ({
    scene: "valley",
    k: floorK,
    top: floorCanvasTop,
    height: below(floorK) - floorCanvasTop,
    res: 1,
    life,
    paint: (g, w, h) => P.paintGlints(g, w, h, sky, H * 0.01, seed),
  });
  return [
    ...upperLayers(c),
    {
      scene: "valley",
      k: 0,
      top: 0,
      height: H * 1.15,
      res: 0.6,
      paint: (g, w, h) => P.paintSky(g, w, h, sky, v.hz * H, dark),
    },
    {
      scene: "valley",
      k: 0.04,
      top: 0,
      height: H * 0.45,
      left: -W * 0.15,
      width: W * 1.3,
      res: 0.5,
      life: "ds-drift",
      paint: (g, w, h) => P.paintCloudsOver(g, w, h, sky, 5),
    },
    ridge(0, 0),
    mist(0, 0.2, 41),
    ridge(1, 0.15),
    mist(1, 0.38, 42),
    ridge(2, 0.4),
    {
      scene: "valley",
      k: floorK,
      top: floorCanvasTop,
      height: below(floorK) - floorCanvasTop,
      res: 1,
      paint: (g, w, h) => P.paintFloor(g, w, h, sky, H * 0.01),
    },
    glints(1, "ds-glint-a"),
    glints(2, "ds-glint-b"),
    mist(2, 0.62, 43),
    ridge(3, 1),
    {
      scene: "valley",
      k: 1,
      top: (v.hills[0] - 0.03) * H,
      height: below(1) - (v.hills[0] - 0.03) * H,
      res: 1,
      paint: (g, w, h) => P.paintHills(g, w, h, sky, 0.03 * H, v.hills[1] * H),
    },
  ];
}

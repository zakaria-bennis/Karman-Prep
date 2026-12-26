// Draws what lies behind the Library's two halves, on two canvases under the book, the constellations and the seam: the
// land (valleyLand.ts), and behind it the night sky over Math (nightSky.ts), which shows through wherever the land has
// none of its own.
import { glPicture } from "./glPicture";
import { NIGHT_FRAG } from "./nightSky";
import { HALVES_FRAG } from "./valleyLand";

/** Everything is in heights of half the stage, from its middle. */
export interface LandView {
  seam: [number, number];
  slid: number;
  /** The middle of each half's own view. */
  at: [number, number, number, number];
  lens: [number, number];
  lively: number;
  /** The two skies open out from the seam, 0 to 1. */
  reveal: number;
  /** The land opens like an iris onto the page behind, 0 to 1, from this point. */
  open: number;
  focus: [number, number];
  /** Half the stage's height, in its own units. */
  half: number;
}

export function valleyScene(box: HTMLElement) {
  const land = glPicture(box, HALVES_FRAG, {
    phone: { from: 330_000, most: 640_000, least: 120_000, slow: 8, fast: 3.5 },
    wide: { from: 700_000, most: 1_500_000, least: 150_000, slow: 16, fast: 7 },
  });
  // the sky is all fine points: it is drawn as sharp as the screen, wherever the device can
  let sky: ReturnType<typeof glPicture>;
  try {
    sky = glPicture(box, NIGHT_FRAG, {
      phone: { from: 900_000, most: 2_600_000, least: 300_000, slow: 7, fast: 3 },
      wide: { from: 2_600_000, most: 6_000_000, least: 500_000, slow: 10, fast: 5 },
    });
  } catch (e) {
    land.dispose();
    throw e;
  }
  const shared = (v: LandView) => ({
    uN: v.seam,
    uS: v.slid,
    uReveal: v.reveal,
    uOpen: v.open,
    uFocus: v.focus,
  });
  return {
    land(time: number, v: LandView) {
      land.draw({
        ...shared(v),
        uTime: time + 40,
        uP: 0.45,
        uNight: 0,
        uIntro: 1,
        uWx: [0, 0, 0, 0],
        uAt: v.at,
        uLens: v.lens,
        uLively: v.lively,
      });
    },
    sky(time: number, v: LandView) {
      sky.draw({ ...shared(v), uTime: time, uSurge: v.lively, uHalfH: v.half });
    },
    dispose() {
      land.dispose();
      sky.dispose();
    },
  };
}

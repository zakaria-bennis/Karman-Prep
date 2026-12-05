// The Library's sky, built and drawn before it is shown. Pressing the Library on the bar builds the
// scene off the page and draws its first frame there (makeSky); the page on screen stays until then
// (whenReady), and LibraryHero takes the finished sky when it mounts (takeSky). Before (2026-12-05,
// iPhone simulator): the code arrived early (load.ts), but making the WebGL stage, its reflections
// and the first frame still took 1 to 2.5 s, all of it after the old page had gone, so the bare
// landscape showed. Nothing is made before the press: no WebGL context is held while the Library
// is not open, past a few seconds after a press that was overtaken.
import type { gsap } from "gsap";
import type { Hero, Stage } from "./stage";
import { loadSky } from "./load";
import { tally } from "../Library";
import type { Domain } from "../skills72";

export interface Sky {
  stage: Stage;
  hero: Hero;
  ctx: gsap.Context;
  still: boolean;
  /** Starts the scene's entrance, held while the sky was off the page. */
  play(): void;
}

/* a frame for the page to paint (the press, the landscape) before the next heavy step */
const frame = () => new Promise((go) => requestAnimationFrame(() => setTimeout(go, 0)));

let making: { still: boolean; sky: Promise<Sky | null> } | null = null;
/* the sky built and drawn, not on the page, and when it is let go if no one takes it */
let waiting: Sky | null = null;
let letGo: ReturnType<typeof setTimeout> | undefined;

const end = (sky: Sky) => {
  sky.ctx.revert();
  sky.stage.dispose();
};

function park(sky: Sky, ms: number) {
  if (waiting && waiting !== sky) end(waiting);
  waiting = sky;
  clearTimeout(letGo);
  letGo = setTimeout(() => {
    if (waiting !== sky) return;
    waiting = null;
    end(sky);
  }, ms);
}

async function build(math: Domain[], still: boolean): Promise<Sky | null> {
  const [{ createStage }, { gsap }, scene] = await loadSky();
  await frame();
  let stage: Stage;
  try {
    stage = createStage(still);
  } catch {
    return null; // a browser that cannot draw WebGL
  }
  await frame();
  let hero!: Hero;
  const ctx = gsap.context(() => {
    // how much of Math is Proficient decides how many constellations are joined up
    const counts = tally(math.flatMap((d) => d.skills));
    hero = scene.build(stage, { mathShare: counts[3] / counts.reduce((a, b) => a + b, 0) });
  });
  // the entrance (the seam, the skies opening, the book) waits until the sky is on the page
  const held = (ctx.data as gsap.core.Animation[]).filter(
    (a) => a instanceof gsap.core.Animation && a.parent === gsap.globalTimeline && !a.paused()
  );
  held.forEach((a) => a.pause());
  await frame();
  stage.warm();
  return { stage, hero, ctx, still, play: () => held.forEach((a) => a.play()) };
}

/** Builds the sky and draws its first frame off the page, then keeps it for LibraryHero to take.
 *  Resolves once it waits (or could not be made: then LibraryHero shows the plain sky). */
export async function makeSky(math: Domain[], still: boolean): Promise<void> {
  if (waiting?.still === still) return park(waiting, 5000);
  if (making?.still !== still) {
    const sky = build(math, still);
    making = { still, sky };
    sky.finally(() => making?.sky === sky && (making = null)).catch(() => {});
  }
  const sky = await making.sky;
  if (sky) park(sky, 5000);
}

/** The sky made for this press, or null if there is none. */
export function takeSky(still: boolean): Sky | null {
  const sky = waiting;
  if (!sky || sky.still !== still) return null;
  waiting = null;
  clearTimeout(letGo);
  return sky;
}

/** The sky left the page. One untouched by a choice is kept a moment, for React to mount the Library
 *  again at once (it does in development); otherwise, or after a moment, it is let go. */
export function putBack(sky: Sky, untouched: boolean) {
  sky.stage.stop();
  if (untouched) park(sky, 0);
  else end(sky);
}

let turn = 0;
/** Shows a pressed tab: at once, or for the Library's sky (`sky` given) once it is built and drawn,
 *  the page on screen staying until then as it does while a tab's code loads. A later press wins. */
export function whenReady(sky: { math: Domain[]; still: boolean } | null, show: () => void) {
  const mine = ++turn;
  if (!sky) return show();
  makeSky(sky.math, sky.still)
    .catch(() => {})
    .then(() => mine === turn && show());
}

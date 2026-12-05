// The Library's sky, built and drawn before it is shown, so a press never opens onto the bare landscape
// (iPhone simulator, 2026-12-05: 0.8 to 3.6 s of it while the WebGL stage, its reflections and the
// first frame were made after the old page had gone).
//
// - keepSky: once the portal's first screen is up, the sky is built when the browser is idle and kept,
//   so a press shows it at once. One sky at most. It is given back when the tab is hidden, a quiz's
//   world comes up, the page is pinched bigger, or the browser takes the context back (then no more
//   are built this visit). Never under reduced motion or Save-Data: those build on the press.
// - whenReady: a press on the Library keeps the page on screen until the sky is ready, at most LIMIT;
//   a later press, or a tap on any other control, wins.
// - takeSky / putBack: LibraryHero takes the sky when it mounts and gives it back when it goes.
import type { gsap } from "gsap";
import type { Hero, Stage } from "./stage";
import { loadSky } from "./load";
import { tally } from "../Library";
import type { Domain } from "../skills72";
import { inFront, onFront, onUncover, onZoom, zoomed } from "@/lib/flight/hold";

export interface Sky {
  stage: Stage;
  hero: Hero;
  ctx: gsap.Context;
  still: boolean;
  /** Its entrance has played: it can be shown again only at once (React mounting twice in development). */
  played: boolean;
  /** Its stage was let go. */
  ended: boolean;
  /** Starts the scene's entrance, held while the sky was off the page. */
  play(): void;
}

/** The longest a press waits for the sky; past it the Library shows and the sky follows there. */
export const LIMIT = 2500;
/** How long a sky made for a press, and not taken, is kept. */
const SHORT = 5000;
/** After the portal mounts, before the sky is built ahead of a press. */
const SETTLE = 1500;

/* a frame for the page to paint (the press, the landscape) before the next heavy step */
const frame = () => new Promise((go) => requestAnimationFrame(() => setTimeout(go, 0)));

let making: { still: boolean; sky: Promise<Sky | null> } | null = null;
/* the sky built and drawn, not on the page, and when it is let go if no one takes it */
let waiting: Sky | null = null;
let letGo: ReturnType<typeof setTimeout> | undefined;
/* the sky on the page */
let shown: Sky | null = null;
/* what the portal wants kept ready (keepSky), and whether the browser took a context back */
let keep: { math: Domain[]; still: boolean } | null = null;
let lost = false;
let soon: (() => void) | null = null;

function end(sky: Sky) {
  if (sky.ended) return;
  sky.ended = true;
  sky.ctx.revert();
  sky.stage.dispose();
}

/* the sky may be kept ready now: wanted, and nothing says to give graphics memory back */
const free = () =>
  keep !== null && !lost && document.visibilityState === "visible" && !zoomed() && !inFront();
const keepable = (sky: Sky) => free() && keep?.still === sky.still && !sky.played;

function park(sky: Sky, ms: number) {
  if (waiting && waiting !== sky) end(waiting);
  waiting = sky;
  clearTimeout(letGo);
  if (keepable(sky)) return;
  letGo = setTimeout(() => {
    if (waiting !== sky) return;
    waiting = null;
    end(sky);
    arm();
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
  const sky: Sky = {
    stage,
    hero,
    ctx,
    still,
    played: false,
    ended: false,
    play: () => {
      sky.played = true;
      held.forEach((a) => a.play());
    },
  };
  // the browser took the context back (short of memory): let it go, and build no more ahead
  stage.renderer.domElement.addEventListener("webglcontextlost", () => {
    if (sky.ended) return;
    lost = true;
    if (waiting === sky) waiting = null;
    if (shown !== sky) end(sky);
  });
  await frame();
  stage.warm();
  return sky;
}

/** Builds the sky and draws its first frame off the page, then keeps it for LibraryHero to take.
 *  Resolves once it waits (or could not be made: then LibraryHero shows the plain sky). */
export async function makeSky(math: Domain[], still: boolean): Promise<void> {
  if (waiting?.still === still) return park(waiting, SHORT);
  if (making?.still !== still) {
    const sky = build(math, still);
    making = { still, sky };
    sky.finally(() => making?.sky === sky && (making = null)).catch(() => {});
  }
  const sky = await making.sky;
  if (sky && !sky.ended) park(sky, SHORT);
}

/** True when a sky is drawn and waiting to be taken. */
export const hasSky = (still: boolean) => waiting?.still === still;

/** The sky made for this press, or null if there is none. */
export function takeSky(still: boolean): Sky | null {
  const sky = waiting;
  if (!sky || sky.still !== still) return null;
  waiting = null;
  clearTimeout(letGo);
  shown = sky;
  return sky;
}

/** The sky left the page. One untouched by a choice is kept a moment, for React to mount the Library
 *  again at once (it does in development); otherwise, or after a moment, it is let go, and the next
 *  is built ahead. */
export function putBack(sky: Sky, untouched: boolean) {
  sky.stage.stop();
  if (shown === sky) shown = null;
  if (untouched && !sky.ended) return park(sky, 0);
  // after the next page has painted: letting a WebGL context go is not free
  requestAnimationFrame(() =>
    setTimeout(() => {
      end(sky);
      arm();
    }, 0)
  );
}

/* ---- built ahead (keepSky) ---- */

/** Builds the next sky when the browser is next idle, if one may be kept and none is there. */
function arm() {
  if (soon || !free() || waiting || making || shown || !keep) return;
  const { math, still } = keep;
  const run = () => {
    soon = null;
    if (free() && !waiting && !making && !shown) makeSky(math, still).catch(() => {});
  };
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run, { timeout: 4000 });
    soon = () => cancelIdleCallback(id);
  } else {
    const id = setTimeout(run, 1000);
    soon = () => clearTimeout(id);
  }
}

/** Something changed that may mean the graphics memory should be given back, or may be used again. */
function check() {
  if (free()) return arm();
  soon?.();
  soon = null;
  if (waiting && !waiting.played) {
    end(waiting);
    waiting = null;
  }
}

const saveData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** While the portal is open, keeps the Library's sky built and drawn ahead of a press (see above).
 *  The sky reads the levels as they were when it was built. Returns the way to stop. */
export function keepSky(math: Domain[], still: boolean): () => void {
  if (still || saveData()) return () => {};
  const mine = { math, still };
  keep = mine;
  document.addEventListener("visibilitychange", check);
  const offs = [onZoom(check), onFront(check), onUncover(check)];
  const settle = setTimeout(arm, SETTLE);
  return () => {
    clearTimeout(settle);
    document.removeEventListener("visibilitychange", check);
    offs.forEach((off) => off());
    // new levels call keepSky again at once: the sky already built is kept for them
    queueMicrotask(() => {
      if (keep !== mine) return;
      keep = null;
      check();
    });
  };
}

/* ---- the press ---- */

let turn = 0;
let unwatch = () => {};

/** Calls `fn` on a tap on any control outside the portal's bar (the bar's own presses call go). */
function watchTaps(fn: () => void): () => void {
  const tap = (e: Event) => {
    const control = (e.target as Element | null)?.closest?.(
      "button, a, input, select, textarea, summary, [role=button], [role=link], [role=tab]"
    );
    if (control && !control.closest("[data-bar]")) fn();
  };
  document.addEventListener("click", tap, true);
  return () => document.removeEventListener("click", tap, true);
}

/** Shows a pressed tab: at once, or for the Library's sky (`sky` given) once it is built and drawn,
 *  at most LIMIT, the page on screen staying until then as it does while a tab's code loads. A later
 *  press wins; so does a tap on any other control, and then `cancelled` is called. */
export function whenReady(
  sky: { math: Domain[]; still: boolean } | null,
  show: () => void,
  cancelled: () => void = () => {}
) {
  const mine = ++turn;
  unwatch();
  unwatch = () => {};
  if (!sky) return show();
  unwatch = watchTaps(() => {
    if (mine !== turn) return;
    turn++;
    unwatch();
    cancelled();
  });
  const limit = new Promise<void>((go) => setTimeout(go, LIMIT));
  Promise.race([makeSky(sky.math, sky.still).catch(() => {}), limit]).then(() => {
    if (mine !== turn) return;
    unwatch();
    show();
  });
}

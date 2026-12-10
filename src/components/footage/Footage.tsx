"use client";

import { PLACEHOLDER } from "@/lib/footage/placeholders";

// The filmed descent behind the site and the portals (founder, 2026-12-08: real footage played as the
// visitor scrolls; approved 2026-12-09). Space in dark mode, the upper air in light mode, down through the
// cloud into a valley at sunset. Cut into frames (lib/footage/frames.ts) and drawn on one canvas.
//
//   journey  the home page: the whole descent, flown by scrolling, or by the page itself (`drive="steps"`:
//            the guided forms send `karman:fly` with a number from 0 to 1 as each answer goes in).
//   rest     every other page and the portals: the valley's last frame, drifting slowly in. No canvas,
//            no script: a picture on the compositor.
//
// How it stays smooth and light (Emil Kowalski's animation-performance and mobile-native rules):
//   - The first picture is a CSS background in the page's own HTML, so it shows before any script runs,
//     and only the one for this mode and this screen shape is ever downloaded.
//   - Scrolling only records where the page is. One requestAnimationFrame loop eases toward it and draws
//     the one frame of the film at that point, and only when it is a different frame. Nothing is ever faded
//     over anything: every picture on screen is a real frame of the film (founder, 2026-12-09: "very fluid
//     and not dissolve from one to another"). The film has about as many frames as the footage itself plays
//     (scripts/dev/footage-build.sh), so a steady scroll plays it like a video. A frame not decoded yet:
//     the frame on screen holds (or steps to the nearest decoded one on the way), never a jump to a frame
//     further off. Frames decode from the camera outwards, ahead of it first. The loop stops when the
//     camera arrives. No React state per frame.
//   - The film runs over the whole page, top to bottom, so it keeps moving behind every section. Its first
//     shot, which moves little, runs by the hero's second screen (FIRST_SHOT in lib/footage/frames.ts),
//     and the rest of the descent spreads over the page after it. While the
//     visitor is still, the stage breathes: a slow drift in, on the compositor (transform only).
//   - Frames download after the page has finished loading, at most six at a time: those just ahead of the
//     camera, the way it is moving, first; then the rest of the film coarse to fine. With Save-Data on,
//     they are not downloaded: the poster stays.
//   - Pinched bigger (lib/flight/hold.ts), the film stops decoding and drawing: its decoded pictures go,
//     downloads wait, and the canvas holds its last frame at its own size until the pinch ends.
//   - Reduced motion, or the page's own "hold still" setting: no easing. A scrolled page jumps between four
//     still moments; a guided form shows the exact point it rests at. The rest frame stops drifting.
import { useEffect, useRef, type CSSProperties } from "react";
import { behind, onLayers, onZoom, show, zoomed, type Layer } from "@/lib/flight/hold";
import {
  COUNTS,
  STILLS,
  BRIGHT_FROM,
  decodeOrder,
  homeFilmAt,
  keep,
  frameAt,
  frameUrl,
  loadOrder,
  nextFrame,
  nightUrl,
  sizeFor,
  nextShown,
  stepsFor,
  SIZE,
  type Mode,
  type Size,
} from "@/lib/footage/frames";
import { HELLO_AT } from "@/app/onboarding/_steps/shared";
import styles from "./footage.module.css";

/** A phone held upright: the stylesheet's own test for the tall pictures (footage.module.css). */
const TALL = "(orientation: portrait) and (max-width: 699px)";
const url = (mode: Mode, size: Size, i: number) => `url("${frameUrl(mode, size, i)}")`;

export default function Footage({
  mode,
  stay,
  drive = "scroll",
  isStill,
  stillEvent,
  veil = false,
  layer = "page",
}: {
  /** A fixed mode; "site": follow the website's own switch (`data-mode` on #ks); "portal": follow the
   *  portal's (`data-kp-mode` on the root). */
  mode: Mode | "site" | "portal";
  stay: "journey" | "rest";
  drive?: "scroll" | "steps";
  /** Whether motion is held still (reduced motion is always checked too). */
  isStill: () => boolean;
  /** The event, on document or window, that says the hold-still setting changed. */
  stillEvent: string;
  /** A veil over the rest frame, so words in a dense page stay readable on it: dusk in dark mode, a
   *  pale haze in light mode. */
  veil?: boolean;
  /** Where this stage sits among the moving pictures (lib/flight/hold.ts): the page's own, or a quiz's
   *  stage in front of the portal's. A covered stage stops drifting. */
  layer?: Layer;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const still = useRef(isStill);
  useEffect(() => {
    still.current = isStill;
  }, [isStill]);

  // the rest frame stops drifting (as the journey's canvas stops drawing) while the page is pinched bigger,
  // so Safari is not asked to re-tile a moving full-screen layer at five times its size (pinch crash,
  // 2026-12-09), and while something lies in front of it, so only the stage in view moves
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const stop = new AbortController();
    const gone = layer === "front" ? show(stage, "front") : () => {};
    const sync = () => {
      // pinched: the drift stops outright (data-zoomed), the setting measured in a quiz pinched to 5x;
      // covered: it pauses where it is (data-held), so it carries on without a jump
      if (zoomed()) stage.dataset.zoomed = "";
      else delete stage.dataset.zoomed;
      if (behind(layer)) stage.dataset.held = "";
      else delete stage.dataset.held;
    };
    sync();
    onZoom(sync, stop.signal);
    const unlisten = onLayers(sync);
    return () => {
      stop.abort();
      unlisten();
      gone();
    };
  }, [layer]);

  useEffect(() => {
    if (stay === "rest") return;
    const canvas = canvasRef.current;
    // willReadFrequently keeps the canvas in main memory: Chrome otherwise caches every frame drawn on the
    // graphics card (+210 MB at peak over the whole film against the old landscape; with it, on par),
    // and Safari reads the same either way (2026-12-09, one dev-server run each, PR 469 report)
    const ctx = canvas?.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!canvas || !ctx) return;
    const ks = document.getElementById("ks");
    const modeNow = (): Mode =>
      mode === "site"
        ? ks?.dataset.mode === "light"
          ? "light"
          : "dark"
        : mode === "portal"
          ? document.documentElement.dataset.kpMode === "light"
            ? "light"
            : "dark"
          : mode;

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const held = () => reduce.matches || still.current();
    let film: Mode = modeNow();
    let size: Size = sizeFor(innerWidth, innerHeight);
    // every frame's small downloaded file, and the decoded pictures of only those near the camera (keep)
    let files: (Blob | undefined)[] = [];
    let frames: (ImageBitmap | undefined)[] = [];
    // frame number -> the film (generation) its decode belongs to, so an old film's decode finishing late
    // never clears the new film's marker for the same frame
    const decoding = new Map<number, number>();
    let settled = Number.NaN; // the camera frame times its heading, last settled
    let target = 0;
    let current = -1;
    // the way the camera is moving (1: down the page, into the valley), so the frames ahead download first
    let heading: 1 | -1 = 1;
    // the frame on the canvas now, so the same one is not drawn again while the camera eases
    let shown = -1;
    let flown = Number(ks?.dataset.flown) || 0;
    // how far the page scrolls, read when its size may have changed, not on every scroll (reading it makes
    // the browser work out the layout)
    let room = 0;
    const measure = () => (room = document.documentElement.scrollHeight - innerHeight);
    let raf = 0;
    let disposed = false;
    let generation = 0;

    const progress = () => {
      if (drive === "steps") return Math.min(1, Math.max(0, flown));
      // the home page runs through the first shot in its first screens (FIRST_SHOT)
      return homeFilmAt(film, room > 0 ? scrollY / room : 0);
    };

    // The canvas takes the stage's size, which is the tallest the screen gets (100lvh), so it does not
    // change, clear and redraw as Safari's address bar slides away mid-scroll. Its pixels are capped at
    // what the frames hold: a frame drawn bigger than it is gains nothing, and the browser scales the
    // canvas up just as well.
    const fit = () => {
      if (zoomed()) return false;
      const w = canvas.clientWidth || innerWidth;
      const h = canvas.clientHeight || innerHeight;
      const frame = SIZE[size];
      const most = Math.min(Math.max(frame.width / w, frame.height / h), 1.5);
      const dpr = Math.min(devicePixelRatio || 1, most);
      const width = Math.round(w * dpr);
      const height = Math.round(h * dpr);
      if (canvas.width === width && canvas.height === height) return false;
      canvas.width = width;
      canvas.height = height;
      return true;
    };

    /** Draws one frame to cover the canvas, as object-fit: cover would. */
    const cover = (img: ImageBitmap) => {
      const cw = canvas.width;
      const ch = canvas.height;
      const s = Math.max(cw / img.width, ch / img.height);
      const w = img.width * s;
      const h = img.height * s;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    };

    const camera = () =>
      Math.round(Math.max(0, current < 0 ? target : current) * (COUNTS[film] - 1));

    /** Decodes frame `i` from its file, if it is wanted and not already decoded or decoding. */
    const decode = (i: number, gen: number) => {
      const file = files[i];
      if (!file || frames[i] || decoding.get(i) === gen || zoomed()) return;
      decoding.set(i, gen);
      const done = () => {
        if (decoding.get(i) === gen) decoding.delete(i);
      };
      createImageBitmap(file)
        .then((bitmap) => {
          done();
          if (
            disposed ||
            gen !== generation ||
            zoomed() ||
            frames[i] ||
            !keep(i, camera(), COUNTS[film], heading)
          ) {
            bitmap.close();
            return;
          }
          frames[i] = bitmap;
          // a frame near the camera is ready: redraw
          if (Math.abs(i - camera()) <= 20) wake();
        })
        .catch(done);
    };

    /** The camera moved to another frame: let go of the pictures now far from it, decode those now near. */
    const settle = () => {
      const at = camera();
      if (at * heading === settled) return;
      settled = at * heading;
      const count = COUNTS[film];
      // the camera's own frame first, then outwards, ahead of it first
      for (const i of decodeOrder(at, count, heading)) decode(i, generation);
      for (let i = 0; i < count; i++) {
        if (keep(i, at, count, heading)) decode(i, generation);
        // the frame on screen stays until another is drawn: a stand-in is never a far key frame
        else if (frames[i] && i !== shown) {
          frames[i]!.close();
          frames[i] = undefined;
        }
      }
    };

    const forget = () => {
      // decodes still running belong to the old film: they close their picture when they finish
      decoding.clear();
      for (const bitmap of frames) bitmap?.close();
      frames = [];
      files = [];
      settled = Number.NaN;
      shown = -1;
    };

    /** Draws the frame at `pos`, at most STEP_MAX frames on from the one on screen (unless `jump`): a frame
     *  that arrives late plays as quick motion toward it, never a cut. True once the wanted frame is up. */
    let painted = 0;
    const draw = (pos: number, jump = false) => {
      settle();
      const want = Math.round(pos * (COUNTS[film] - 1));
      // how far the film may move this paint: STEP_MAX per sixtieth of a second since the last one
      const now = performance.now();
      const max = stepsFor(painted ? Math.min(250, now - painted) : 1000 / 60);
      painted = now;
      const i = nextShown(frames, want, shown, jump, max);
      const a = frames[i];
      if (!a) return false;
      if (i !== shown) {
        cover(a);
        shown = i;
      }
      canvas.dataset.on = "";
      const arrived = shown === want;
      // the guided forms' words turn dark while the sky behind them is bright (intake.css)
      if (drive === "steps" && ks) {
        const light = film === "light" ? "day" : pos >= BRIGHT_FROM.dark ? "dawn" : "night";
        if (ks.dataset.light !== light) ks.dataset.light = light;
      }
      return arrived;
    };

    const tick = () => {
      raf = 0;
      // pinched bigger: hold the last frame until the page is back at its own size
      if (zoomed()) return;
      if (held()) {
        // a guided form rests where its words were measured to read (onboarding/_steps/shared.ts): that
        // exact point, with no glide; a scrolled page jumps between four still moments
        if (drive === "steps") current = target;
        else {
          const stills = STILLS[film];
          current = stills[Math.min(stills.length - 1, Math.floor(target * stills.length))];
        }
        draw(current, true);
        return;
      }
      if (current < 0) current = target;
      current += (target - current) * 0.22;
      if (Math.abs(target - current) < 0.0004) current = target;
      const arrived = draw(current);
      // keep painting while the camera glides, or while the film is still stepping up to it
      if (current !== target || !arrived) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      const to = progress();
      if (to !== target) heading = to > target ? 1 : -1;
      target = to;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    // fetches waiting for the page to be back at its own size (see onZoomed)
    let paused: (() => void)[] = [];
    const load = (gen: number) => {
      // Save-Data asks for less: the poster stays, and the film is not downloaded
      const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        ?.saveData;
      if (saving) return;
      // each time a download finishes, the next is chosen from where the camera is then: the frames just
      // ahead of it first (nextFrame), then the film coarse to fine
      const order = loadOrder(COUNTS[film]);
      const asked = new Uint8Array(COUNTS[film]);
      const one = () => {
        if (disposed || gen !== generation) return;
        if (zoomed()) {
          paused.push(one);
          return;
        }
        const i = nextFrame(asked, camera(), heading, order);
        if (i < 0) return;
        asked[i] = 1;
        fetch(frameUrl(film, size, i))
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
          .then((file) => {
            if (disposed || gen !== generation) return;
            files[i] = file;
            if (keep(i, camera(), COUNTS[film], heading)) decode(i, gen);
          })
          .catch(() => {})
          .finally(one);
      };
      for (let k = 0; k < 6; k++) one();
    };

    // A new film (the other mode, or another screen shape): the canvas keeps showing the last frame drawn
    // until the new film's frame for this point arrives, rather than dropping back to the poster.
    const restart = () => {
      generation++;
      // the last frame stays on the canvas until the new film's arrives; the old pictures can go
      forget();
      frames = new Array(COUNTS[film]);
      files = new Array(COUNTS[film]);
      load(generation);
    };

    const onResize = () => {
      measure();
      const s = sizeFor(innerWidth, innerHeight);
      if (s !== size && !zoomed()) {
        size = s;
        fit();
        restart();
      } else if (fit()) {
        // a cleared canvas: draw the frame again
        current = -1;
        shown = -1;
      }
      wake();
    };
    // the site's light or dark switch: the other film
    const onMode = () => {
      const m = modeNow();
      if (m === film) return;
      film = m;
      // the other mode's poster shows until the new film's frame is drawn, so light-mode words never sit
      // on the dark film (or dark words on the light one)
      delete canvas.dataset.on;
      restart();
      wake();
    };
    // Pinched bigger: the film stops decoding and drawing. Its decoded pictures go and downloads wait; the
    // canvas keeps its size and the last frame drawn (one picture), so at the page's own size that frame is
    // there at once, with no fade and no download, and the frames near it decode again from the files
    // already fetched.
    let wasZoomed = false;
    const onZoomed = () => {
      if (zoomed()) {
        if (wasZoomed) return;
        wasZoomed = true;
        for (const bitmap of frames) bitmap?.close();
        frames = new Array(COUNTS[film]);
        settled = Number.NaN;
        return;
      }
      if (!wasZoomed) return onResize();
      wasZoomed = false;
      const waiting = paused;
      paused = [];
      for (const one of waiting) one();
      onResize();
      current = -1;
      wake();
    };
    const onFly = (e: Event) => {
      flown = Number((e as CustomEvent).detail) || 0;
      wake();
    };

    fit();
    measure();
    target = progress();
    // wait for the page itself to finish loading, so the frames never compete with its own files
    const begin = () => restart();
    if (document.readyState === "complete") begin();
    else addEventListener("load", begin, { once: true });

    const stop = new AbortController();
    const signal = stop.signal;
    addEventListener("scroll", wake, { passive: true, signal });
    addEventListener("resize", onResize, { signal });
    // the page grows as its sections arrive
    const grow = new ResizeObserver(() => {
      measure();
      wake();
    });
    grow.observe(document.body);
    onZoom(onZoomed, signal);
    reduce.addEventListener("change", wake, { signal });
    document.addEventListener(stillEvent, wake, { signal });
    window.addEventListener(stillEvent, wake, { signal });
    if (drive === "steps") document.addEventListener("karman:fly", onFly, { signal });
    const watch = new MutationObserver(onMode);
    if (mode === "site" && ks)
      watch.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    if (mode === "portal")
      watch.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-kp-mode"],
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      forget(); // let the decoded frames go with the page
      stop.abort();
      watch.disconnect();
      grow.disconnect();
      removeEventListener("load", begin);
    };
  }, [mode, stay, drive, stillEvent]);

  // the first picture, for each mode and each screen shape; the stylesheet shows the one that applies. A
  // guided form starts at its hello (HELLO_AT), where its words were measured to read: with Save-Data on it
  // is all the form ever shows (the light film's frame 0 is too grey for them)
  const first = (m: Mode) =>
    stay === "rest"
      ? COUNTS[m] - 1
      : drive === "steps"
        ? frameAt(m, HELLO_AT)
        : frameAt(m, homeFilmAt(m, 0));
  const home = stay === "journey" && drive === "scroll";
  const pictures = {
    "--ft-dark-wide": url("dark", "desktop", first("dark")),
    "--ft-dark-tall": url("dark", "phone", first("dark")),
    "--ft-light-wide": url("light", "desktop", first("light")),
    "--ft-light-tall": url("light", "phone", first("light")),
    // the home page: the same first frame a few dozen pixels wide, inlined, under the full one, so the
    // hero shows Earth at first paint before the poster arrives (lib/footage/placeholders.ts)
    ...(home && {
      "--ft-dark-wide-lo": `url("${PLACEHOLDER.dark.desktop}")`,
      "--ft-dark-tall-lo": `url("${PLACEHOLDER.dark.phone}")`,
      "--ft-light-wide-lo": `url("${PLACEHOLDER.light.desktop}")`,
      "--ft-light-tall-lo": `url("${PLACEHOLDER.light.phone}")`,
    }),
    // the dark portals rest at night (footage.module.css)
    ...(mode === "portal" && {
      "--ft-night-wide": `url("${nightUrl("desktop")}")`,
      "--ft-night-tall": `url("${nightUrl("phone")}")`,
    }),
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      style={pictures}
      data-stay={stay}
      data-mode={mode}
      data-veil={veil || undefined}
      data-backdrop=""
      aria-hidden="true"
    >
      {/* the full first picture asked for first, before the scripts and fonts it would otherwise queue
          behind (a CSS background is found only once the stylesheet is in); the site opens in dark mode */}
      {home && (
        <>
          <link
            rel="preload"
            as="image"
            href={frameUrl("dark", "phone", first("dark"))}
            media={TALL}
            fetchPriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={frameUrl("dark", "desktop", first("dark"))}
            media={`not all and ${TALL}`}
            fetchPriority="high"
          />
        </>
      )}
      <div className={styles.poster} />
      {stay === "journey" && <canvas ref={canvasRef} className={styles.canvas} />}
    </div>
  );
}

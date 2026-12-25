/*
 * The one film on the page. Two <video> elements take turns: while one place plays, the next is
 * loaded behind it, and near the end it is dissolved in over the top (clips.ts). The film is kept
 * between screens: whichever backdrop was mounted last shows it, and when that one leaves, the film
 * goes back to the one before (a quiz opens over the portal and closes again) or waits a moment for
 * the next screen, still at the same frame. So nothing ever starts again in front of the student.
 *
 * It never shows a spinner or a blank: the backdrop's own still picture (portal.css, .kp-film) is the
 * first frame of the place this visit starts on, and it stays whenever the film cannot play: reduced motion, data
 * saver, a browser that blocks autoplay, no network.
 */
import { MOTION_EVENT, prefersStill } from "@/lib/painting/motion";
import {
  DISSOLVE_S,
  FILM,
  MODE_DISSOLVE_S,
  VISIT_ATTR,
  filmUrl,
  firstClip,
  nextClip,
  type FilmMode,
  type FilmSize,
} from "./clips";

/** How long the film waits, off the page, for the next screen before it is put away. */
const PARK_MS = 4000;
/** A clip that failed to load is asked for again after this long. */
const RETRY_MS = 8000;

interface Stage {
  el: HTMLDivElement;
  front: HTMLVideoElement;
  back: HTMLVideoElement;
  mode: FilmMode;
  size: FilmSize;
  index: number;
  /** A dissolve is under way, or waiting for its clip to load. */
  crossing: boolean;
  /** The first frame has played. */
  on: boolean;
  /** The first clip has been asked for, or is about to be. */
  begun: boolean;
  /** Bumped whenever the clip behind is changed, so an older load's answer is dropped. */
  load: number;
  timers: Set<ReturnType<typeof setTimeout>>;
  stop: () => void;
}

let stage: Stage | null = null;
const hosts: HTMLElement[] = [];
let parkTimer: ReturnType<typeof setTimeout> | null = null;

const root = () => document.documentElement;
const startAt = (mode: FilmMode) => firstClip(mode, Number(root().getAttribute(VISIT_ATTR)) || 0);
const modeNow = (): FilmMode => (root().getAttribute("data-kp-mode") === "dark" ? "night" : "day");

function saveData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return c?.saveData === true;
}

/** The page flag a test sets (before the page loads) to see the film play. */
export const FILM_IN_TESTS = "kpFilmInTests";

/**
 * A browser driven by a test keeps the still picture, unless the test asks for the film. A playing
 * film holds its connection open, so Playwright's "network idle" never comes, and its "reduced
 * motion" setting was seen to drop after a second page load (2026-12-18), so it cannot be relied on.
 */
function driven(): boolean {
  if (navigator.webdriver !== true) return false;
  return (window as unknown as Record<string, unknown>)[FILM_IN_TESTS] !== true;
}

function makeVideo(): HTMLVideoElement {
  const v = document.createElement("video");
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.setAttribute("muted", "");
  v.setAttribute("playsinline", "");
  v.preload = "auto";
  v.disablePictureInPicture = true;
  v.tabIndex = -1;
  return v;
}

function later(s: Stage, fn: () => void, ms: number) {
  const t = setTimeout(() => {
    s.timers.delete(t);
    if (stage === s) fn();
  }, ms);
  s.timers.add(t);
}

function play(v: HTMLVideoElement) {
  // a browser that blocks autoplay (Low Power Mode) leaves the still picture; the next press tries again
  // (an old browser's play() returns nothing)
  v.play()?.catch(() => {});
}

/** Loads a clip behind the one playing. */
function loadBehind(s: Stage, mode: FilmMode, index: number) {
  const key = `${mode}:${index}`;
  if (s.back.dataset.clip === key && !s.back.error) return;
  s.load += 1;
  const clip = FILM[mode][index];
  s.back.toggleAttribute("data-push", false);
  s.back.dataset.clip = key;
  s.back.src = filmUrl(mode, s.size, clip);
  s.back.load();
}

/** Dissolves the clip behind in over the one playing, then makes it the one playing. */
function cross(s: Stage, mode: FilmMode, index: number, seconds: number) {
  s.crossing = true;
  const token = s.load;
  const go = () => {
    if (stage !== s || token !== s.load) return;
    const { front, back } = s;
    back.currentTime = 0;
    back.toggleAttribute("data-push", FILM[mode][index].push === true);
    back.style.zIndex = "2";
    front.style.zIndex = "1";
    play(back);
    back.style.transition = `opacity ${seconds}s cubic-bezier(0.45, 0, 0.55, 1)`;
    // read once, so the browser starts the fade from clear
    void back.offsetWidth;
    back.style.opacity = "1";
    later(
      s,
      () => {
        front.pause();
        front.style.transition = "none";
        front.style.opacity = "0";
        s.front = back;
        s.back = front;
        s.mode = mode;
        s.index = index;
        s.crossing = false;
        follow(s);
      },
      seconds * 1000 + 50
    );
  };
  if (s.back.readyState >= 3) go();
  else s.back.addEventListener("canplay", go, { once: true });
}

/** After a dissolve, or when the mode changes: turn to the other film, or line up the next place. */
function follow(s: Stage) {
  if (s.crossing) return;
  const want = modeNow();
  if (want !== s.mode) {
    loadBehind(s, want, startAt(want));
    cross(s, want, startAt(want), MODE_DISSOLVE_S);
    return;
  }
  loadBehind(s, s.mode, nextClip(s.mode, s.index));
}

function tick(s: Stage, v: HTMLVideoElement) {
  if (v !== s.front || s.crossing || !Number.isFinite(v.duration)) return;
  if (v.currentTime < v.duration - DISSOLVE_S - 0.4) return;
  cross(s, s.mode, nextClip(s.mode, s.index), DISSOLVE_S);
}

/** Holds the film still and shows the backdrop's own picture instead, or lets it run again. */
function rest(s: Stage) {
  const still = prefersStill();
  s.el.toggleAttribute("data-still", still);
  if (still) {
    s.front.pause();
    s.back.pause();
    return;
  }
  if (!s.begun) {
    // a moment later, so a page that sets its mode as it mounts (QuizWorld) starts on the right film
    s.begun = true;
    return later(s, () => begin(s), 60);
  }
  play(s.front);
  if (s.crossing) play(s.back);
  if (s.on) follow(s);
}

/** Asks for the first place of the film for the mode the page is in now. */
function begin(s: Stage) {
  if (saveData() || s.on) return;
  const { front } = s;
  s.mode = modeNow();
  s.index = startAt(s.mode);
  const clip = FILM[s.mode][s.index];
  front.toggleAttribute("data-push", clip.push === true);
  front.dataset.clip = `${s.mode}:${s.index}`;
  front.src = filmUrl(s.mode, s.size, clip);
  front.style.opacity = "1";
  front.style.zIndex = "2";
  if (!prefersStill()) play(front);
}

/** The first frame is on the screen: lay the film over the still picture, and line up the next place. */
function started(s: Stage, v: HTMLVideoElement) {
  if (s.on || v !== s.front) return;
  s.on = true;
  s.el.setAttribute("data-on", "");
  hosts.at(-1)?.setAttribute("data-painted", "");
  follow(s);
}

function create(): Stage {
  const el = document.createElement("div");
  el.className = "kp-film-stage";
  const front = makeVideo();
  const back = makeVideo();
  el.append(front, back);
  const phone = matchMedia("(max-width: 700px) and (orientation: portrait)").matches;
  const s: Stage = {
    el,
    front,
    back,
    mode: modeNow(),
    size: phone ? "phone" : "desktop",
    index: 0,
    crossing: false,
    on: false,
    begun: false,
    load: 0,
    timers: new Set(),
    stop: () => {},
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const onMode = new MutationObserver(() => {
    if (s.on) {
      if (!prefersStill()) follow(s);
    } else if (front.dataset.clip && s.mode !== modeNow()) begin(s);
  });
  const onRest = () => rest(s);
  const onSeen = () => {
    if (document.visibilityState === "visible") rest(s);
  };
  const onPress = () => {
    if (!prefersStill() && s.front.paused) rest(s);
  };
  for (const v of [front, back]) {
    v.addEventListener("playing", () => started(s, v));
    v.addEventListener("timeupdate", () => tick(s, v));
    v.addEventListener("ended", () => tick(s, v));
    v.addEventListener("error", () => {
      if (!v.dataset.clip) return;
      // the still picture, or the last frame, stays; ask for the clip again in a while
      later(
        s,
        () => {
          const src = v.src;
          v.src = src;
          v.load();
          if (v === s.front && !s.on) play(v);
        },
        RETRY_MS
      );
    });
  }
  onMode.observe(root(), { attributes: true, attributeFilter: ["data-kp-mode"] });
  window.addEventListener(MOTION_EVENT, onRest);
  reduce.addEventListener("change", onRest);
  document.addEventListener("visibilitychange", onSeen);
  window.addEventListener("pointerdown", onPress, { passive: true });
  s.stop = () => {
    onMode.disconnect();
    window.removeEventListener(MOTION_EVENT, onRest);
    reduce.removeEventListener("change", onRest);
    document.removeEventListener("visibilitychange", onSeen);
    window.removeEventListener("pointerdown", onPress);
    for (const t of s.timers) clearTimeout(t);
    s.timers.clear();
    for (const v of [front, back]) {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
    el.remove();
  };
  return s;
}

/** Draws the film as it is on the screen now, for the glass that reflects it (mirror.ts). False while it is not
 *  playing: the backdrop's still picture shows then. */
export function drawFilm(
  to: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength: number
): boolean {
  const s = stage;
  if (!s?.on || s.el.hasAttribute("data-still") || s.front.readyState < 2) return false;
  to.globalAlpha = strength;
  to.drawImage(s.front, 0, 0, w, h);
  if (s.crossing && s.back.readyState >= 2) {
    to.globalAlpha = strength * (Number(getComputedStyle(s.back).opacity) || 0);
    to.drawImage(s.back, 0, 0, w, h);
  }
  to.globalAlpha = 1;
  return true;
}

/** Puts the film in the backdrop mounted last. */
function adopt() {
  const host = hosts.at(-1);
  if (!host) return;
  if (parkTimer) clearTimeout(parkTimer);
  parkTimer = null;
  const s = (stage ??= create());
  if (s.el.parentElement !== host) host.append(s.el);
  if (s.on) host.setAttribute("data-painted", "");
  // a video moved on the page may have been paused by the move
  rest(s);
}

/**
 * Shows the film in this backdrop until the returned function is called. With several backdrops on
 * the page (a quiz over the portal) the one mounted last shows it.
 */
export function showFilm(host: HTMLElement): () => void {
  // nowhere to ask about the screen (a test page, a very old browser): the still picture stays
  if (typeof matchMedia !== "function" || driven()) return () => {};
  hosts.push(host);
  adopt();
  return () => {
    const at = hosts.lastIndexOf(host);
    if (at >= 0) hosts.splice(at, 1);
    if (hosts.length) return adopt();
    const s = stage;
    if (!s) return;
    parkTimer = setTimeout(() => {
      parkTimer = null;
      if (hosts.length || stage !== s) return;
      stage = null;
      s.stop();
    }, PARK_MS);
  };
}

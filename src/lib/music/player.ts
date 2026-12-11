// The site's music: one player for the whole tab (founder, 2026-12-10, "Go with that").
//   arrival  the home page's opening
//   night    the student and parent portals in dark mode
//   day      the same portals in light mode
// It is on for every visitor unless they turned it off (founder, 2026-12-11: "i want audio by default but
// not too loud to be shocking"). Browsers allow sound only after a tap, so nothing is fetched and nothing
// plays until the visitor's first tap or key on the page; then it fades in slowly (FIRST_FADE) to a quiet
// LEVEL. The speaker button turns it off, and that choice is kept in this browser (MUSIC_KEY). A visitor
// who saves data hears nothing until they press the speaker button themselves.
// Only one track sounds at a time: a new one fades in over FADE seconds while the old one fades out, so
// a light/dark switch crossfades. The music fades out while the tab is hidden, while a quiz, an exam or
// the calculator is open (hush), and when the page that asked for it closes.
// Fades go through Web Audio, because an iPhone ignores an audio element's own volume.

export type Track = "arrival" | "day" | "night";

/** This browser's choice: "on" or "off" (absent: on). */
export const MUSIC_KEY = "karman-music";
/** Seconds a track takes to fade in or out. */
export const FADE = 1;
/** Seconds the first sound of a visit takes to fade in, so it never startles. */
export const FIRST_FADE = 3.5;
/** How loud the music sits under the page (the files are levelled to about -18 LUFS): quiet, a bed
 *  under the page rather than a soundtrack over it. */
export const LEVEL = 0.32;

type Voice = {
  el: HTMLAudioElement;
  gain: GainNode | null;
  /** Ends the volume steps of a fade without Web Audio. */
  stop: (() => void) | null;
  /** The pause waiting at the end of a fade out. */
  pause: ReturnType<typeof setTimeout> | null;
  playing: boolean;
};

export type MusicState = {
  /** The visitor's choice. */
  on: boolean;
  /** A track is sounding (or fading in) now. */
  playing: boolean;
};

const UNLOCK = ["click", "keydown", "touchend"] as const;

let on = false;
let unlocked = false;
/** Nothing has sounded yet this visit: the next fade in is the slow first one. */
let first = true;
let armed = false;
let wanted: { track: Track; id: number; family: Track[] } | null = null;
let hushes = 0;
let ctx: AudioContext | null = null;
let started = false;
let nextId = 0;
const voices = new Map<Track, Voice>();
const listeners = new Set<() => void>();
let state: MusicState = { on: false, playing: false };

/** The kept choice, or null when this browser has never chosen. */
function readChoice(): boolean | null {
  try {
    const kept = localStorage.getItem(MUSIC_KEY);
    return kept === "on" ? true : kept === "off" ? false : null;
  } catch {
    return null;
  }
}

function keepChoice(next: boolean) {
  try {
    localStorage.setItem(MUSIC_KEY, next ? "on" : "off");
  } catch {
    /* private window or storage blocked: the choice lasts for this page */
  }
}

/** The smaller file this browser can play: Opus where it can, AAC everywhere else (every Safari). */
export function sourceFor(track: Track, el: Pick<HTMLAudioElement, "canPlayType">): string {
  const opus = el.canPlayType('audio/webm; codecs="opus"');
  return `/music/${track}.${opus === "" ? "m4a" : "webm"}`;
}

function context(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

function voice(track: Track): Voice {
  const kept = voices.get(track);
  if (kept) return kept;
  const el = new Audio();
  el.loop = true;
  el.preload = "auto";
  el.src = sourceFor(track, el);
  let gain: GainNode | null = null;
  const ac = context();
  if (ac) {
    try {
      gain = ac.createGain();
      gain.gain.value = 0;
      ac.createMediaElementSource(el).connect(gain);
      gain.connect(ac.destination);
    } catch {
      gain = null;
    }
  }
  if (!gain) el.volume = 0;
  const v: Voice = { el, gain, stop: null, pause: null, playing: false };
  voices.set(track, v);
  return v;
}

/** Moves a voice's loudness to `to` over `secs` seconds. */
function ramp(v: Voice, to: number, secs = FADE) {
  v.stop?.();
  v.stop = null;
  if (v.gain && ctx) {
    const g = v.gain.gain;
    const now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(to, now + secs);
    return;
  }
  // no Web Audio: step the element's own volume (desktop browsers honour it)
  const from = v.el.volume;
  const t0 = Date.now();
  const timer = setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / (secs * 1000));
    v.el.volume = from + (to - from) * k;
    if (k === 1) clearInterval(timer);
  }, 50);
  v.stop = () => clearInterval(timer);
}

function hidden() {
  return typeof document !== "undefined" && document.visibilityState === "hidden";
}

/** The track that should sound now, or null for silence. */
function target(): Track | null {
  if (!on || !unlocked || hushes > 0 || hidden() || !wanted) return null;
  return wanted.track;
}

function publish() {
  const playing = [...voices.values()].some((v) => v.playing);
  if (state.on === on && state.playing === playing) return;
  state = { on, playing };
  listeners.forEach((l) => l());
}

/** Starts and at once stops each track the page may switch to, silently, inside the tap: an iPhone then
 *  lets it play later without a tap of its own (a light/dark switch crossfades to the other one). */
function prime() {
  for (const track of wanted?.family ?? []) {
    const v = voice(track);
    if (v.playing) continue;
    const p = v.el.play();
    if (p)
      p.then(
        () => {
          if (!v.playing) v.el.pause();
        },
        () => undefined
      );
  }
}

/** Brings every voice in line with target(). Runs inside the tap that unlocked sound, so play() is allowed. */
function sync() {
  const now = target();
  if (now) {
    const ac = context();
    if (ac && ac.state !== "running") void ac.resume().catch(() => undefined);
  }
  for (const [track, v] of voices) {
    if (track === now || !v.playing) continue;
    v.playing = false;
    ramp(v, 0);
    if (v.pause) clearTimeout(v.pause);
    v.pause = setTimeout(
      () => {
        v.pause = null;
        if (!v.playing) v.el.pause();
      },
      FADE * 1000 + 50
    );
  }
  if (now) {
    const v = voice(now);
    if (v.pause) clearTimeout(v.pause);
    v.pause = null;
    if (!v.playing) {
      v.playing = true;
      ramp(v, LEVEL, first ? FIRST_FADE : FADE);
      first = false;
      const p = v.el.play();
      // refused (no tap yet, or the file failed): silent again, and the button says so
      if (p)
        p.catch(() => {
          v.playing = false;
          publish();
        });
    }
  }
  publish();
}

function onUnlock() {
  disarm();
  unlocked = true;
  sync();
  if (on) prime();
}

function arm() {
  if (armed || unlocked) return;
  armed = true;
  for (const t of UNLOCK) window.addEventListener(t, onUnlock, { capture: true });
}

function disarm() {
  if (!armed) return;
  armed = false;
  for (const t of UNLOCK) window.removeEventListener(t, onUnlock, { capture: true });
}

function onVisibility() {
  sync();
}

function onStorage(e: StorageEvent) {
  if (e.key !== MUSIC_KEY) return;
  on = e.newValue === "on";
  // turned on in another tab: this one still waits for a tap of its own
  if (on && !unlocked) arm();
  sync();
}

/** Reads the kept choice and starts listening; once per tab. */
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const kept = readChoice();
  // a visitor who saves data is never played to without pressing the button itself
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  on = kept ?? !saveData;
  if (on) arm();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("storage", onStorage);
  publish();
}

/** A page asks for its track; the returned function gives it back (unmounting, or a theme switch).
 *  `family`: every track the page may switch to, made ready inside the first tap (prime). */
export function ask(track: Track, family: Track[] = [track]): () => void {
  start();
  const id = ++nextId;
  wanted = { track, id, family };
  sync();
  return () => {
    if (wanted?.id !== id) return;
    wanted = null;
    sync();
  };
}

/** Silence while a quiz, exam or calculator is open; the returned function lifts it. */
export function hush(): () => void {
  hushes += 1;
  sync();
  let lifted = false;
  return () => {
    if (lifted) return;
    lifted = true;
    hushes -= 1;
    sync();
  };
}

/** The intro's "Play with sound": call it from the press itself. It only ever turns the music on, so a
 *  second press never silences it (the speaker button does that). */
export function turnOn() {
  start();
  if (!on) {
    on = true;
    keepChoice(true);
  }
  disarm();
  unlocked = true;
  sync();
  prime();
}

/** The speaker button: call it from the press itself, so the browser lets the music start. */
export function toggle() {
  start();
  if (!on) return turnOn();
  on = false;
  keepChoice(false);
  sync();
}

export function subscribe(listener: () => void): () => void {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getState(): MusicState {
  return state;
}

const SERVER_STATE: MusicState = { on: false, playing: false };
export function getServerState(): MusicState {
  return SERVER_STATE;
}

/** Tests only: forgets everything, as a fresh tab would. */
export function resetForTests() {
  disarm();
  for (const v of voices.values()) {
    v.stop?.();
    if (v.pause) clearTimeout(v.pause);
  }
  voices.clear();
  listeners.clear();
  if (started) {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("storage", onStorage);
  }
  on = false;
  unlocked = false;
  first = true;
  wanted = null;
  hushes = 0;
  ctx = null;
  started = false;
  state = { on: false, playing: false };
}

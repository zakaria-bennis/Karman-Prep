// The one place Karman's sounds are played. Every sound in catalog.ts, and the two picture-timed
// scores (the quiz's last-question transition and the fox's tails), go out through here, so the
// switches below are obeyed everywhere:
//
//   Settings, Sounds           everything (setSound)
//   Settings, the three kinds  answers, typing and taps, coins and rewards (setSoundKinds)
//   Settings, Effects volume   one gain before the speakers (setSoundVolume)
//   The quiz's More menu       the sounds that belong to a quiz (quiz-switch.ts)
//   Reduce motion              the sounds that belong to a movement
//
// A browser only lets a page make sound after the visitor has pressed something, so a sound asked
// for before the first press is simply not heard.
import { prefersStill } from "@/lib/painting/motion";
import { SOUNDS, coinShower, type Kind, type Sound, type SoundId } from "./catalog";
import { render } from "./dsp";
import { quizSoundsEnabled } from "./quiz-switch";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = true;
/* how loud every sound is, 0 to about 2 (Settings: Effects volume; 70% is 1) */
let level = 1;
const kinds: Record<Kind, boolean> = { taps: true, answers: true, rewards: true };
const buffers = new Map<string, AudioBuffer>();

export const setSound = (value: boolean) => {
  on = value;
};
export const setSoundKinds = (next: { answers: boolean; keys: boolean; rewards: boolean }) => {
  kinds.answers = next.answers;
  kinds.taps = next.keys;
  kinds.rewards = next.rewards;
};
export const setSoundVolume = (percent: number) => {
  level = (Math.max(0, Math.min(100, percent)) / 70) ** 2;
  if (master) master.gain.value = level;
};

/** Whether this sound may be heard right now. */
export function allowed(sound: Pick<Sound, "kind" | "quiz" | "moves">): boolean {
  if (typeof window === "undefined" || !on || !kinds[sound.kind]) return false;
  if (sound.quiz && !quizSoundsEnabled()) return false;
  return !(sound.moves && prefersStill());
}

function audio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      ctx = new Ctx();
      // one gain for the volume, then a gentle limiter so sounds that overlap never get loud
      master = ctx.createGain();
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -10;
      limit.knee.value = 6;
      limit.ratio.value = 8;
      limit.attack.value = 0.003;
      limit.release.value = 0.2;
      master.connect(limit).connect(ctx.destination);
    }
    master!.gain.value = level;
    // a phone keeps sound asleep until something is pressed; whatever is queued plays on waking
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/* ---------- what was played, for the audition page and for checking in a browser ---------- */

export interface Heard {
  id: string;
  /** milliseconds since the page opened */
  at: number;
}
const heard: Heard[] = [];
const listeners = new Set<() => void>();
/** The last sounds played, oldest first (200 at most). */
export const soundLog = (): readonly Heard[] => heard;
export function subscribeSoundLog(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function note(id: string) {
  heard.push({ id, at: Math.round(performance.now()) });
  if (heard.length > 200) heard.shift();
  for (const l of listeners) l();
}

/* ---------- playing ---------- */

export interface PlayOptions {
  /** seconds from now */
  delay?: number;
  /** pitch and speed together: 2 is an octave up */
  rate?: number;
}

/** Plays any sound (a catalog one, a coin payout, a take being auditioned). Never throws. */
export function playSound(id: string, sound: Sound, { delay = 0, rate = 1 }: PlayOptions = {}) {
  if (!allowed(sound)) return;
  // the same sound asked for twice in one breath (two listeners, a double render) is heard once
  const last = heard[heard.length - 1];
  if (!delay && last?.id === id && performance.now() - last.at < 40) return;
  const a = audio();
  if (!a || !master) return;
  try {
    let buffer = buffers.get(id);
    if (!buffer) {
      const samples = render(sound.layers, a.sampleRate, sound.peakDb);
      buffer = a.createBuffer(1, samples.length, a.sampleRate);
      buffer.getChannelData(0).set(samples);
      buffers.set(id, buffer);
    }
    const source = a.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(master);
    source.start(a.currentTime + delay);
    note(id);
  } catch {
    /* sound is only an extra: no sound is never a reason to stop anything */
  }
}

export const play = (id: SoundId, options?: PlayOptions) => playSound(id, SOUNDS[id], options);

/** A payout of `n` coins (a reward box). */
export const playCoins = (n: number) => {
  const sound = coinShower(n);
  playSound(`coins-${sound.layers.length}`, sound);
};

/**
 * For the two scores that are timed to a picture (the last-question transition, the fox's tails):
 * the audio clock and the node to play into, or null when coins and rewards are switched off.
 */
export function outlet(): { ctx: AudioContext; out: AudioNode } | null {
  if (!allowed({ kind: "rewards", quiz: true, moves: true })) return null;
  const a = audio();
  return a && master ? { ctx: a, out: master } : null;
}

/** A short vibration. Android phones only: an iPhone's browser ignores it. */
export const buzz = (ms = 12) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported: nothing to do */
  }
};

/** For tests: forget the audio context and every switch. */
export function resetSoundForTests() {
  ctx = null;
  master = null;
  on = true;
  level = 1;
  kinds.taps = kinds.answers = kinds.rewards = true;
  buffers.clear();
  heard.length = 0;
}

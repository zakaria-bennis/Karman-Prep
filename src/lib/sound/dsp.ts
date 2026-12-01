// The one instrument behind every Karman sound, worked out sample by sample in plain math: no
// recordings, no samples, nothing taken from another app. The same function fills the browser's
// buffers (engine.ts) and the WAV files that are measured (scripts/sounds/render-sounds.ts), so a
// measured sound is the sound a student hears.
//
// Three voices, and nothing else:
//   note   a soft mallet on a wooden bar: a sine, the bar's two quiet overtones that die away
//          sooner, and the small knock of the mallet landing
//   air    a breath of filtered noise that sweeps up or down (a page, a door)
//   click  a few milliseconds of filtered noise (a key)

/** [frequency multiple, loudness, share of the note's length it rings for] */
export type Overtone = [mult: number, gain: number, ring: number];

export type Layer =
  | {
      kind: "note";
      /** seconds from the start of the sound */
      at: number;
      /** Hz */
      f: number;
      gain: number;
      /** seconds until it has died away */
      ring: number;
      /** seconds to swell in; a few thousandths, so there is never a click */
      attack?: number;
      /** overtones; the soft mallet when left out */
      partials?: Overtone[];
      /** starts this many times higher and settles onto `f` within `glideFor` seconds */
      glide?: number;
      glideFor?: number;
      /** how hard the mallet's knock is against the note, 0 for none (0.3 when left out) */
      strike?: number;
    }
  | { kind: "air"; at: number; dur: number; gain: number; from: number; to: number; q?: number }
  | { kind: "click"; at: number; dur: number; gain: number; f: number; q?: number };

/** A soft octave, and the overtone a marimba bar has near four times its note, gone at once. */
export const MALLET: Overtone[] = [
  [1, 1, 1],
  [2, 0.14, 0.45],
  [3.98, 0.06, 0.25],
];
/** Rounder and darker: for the low, gentle sounds (a miss, a tap, a thump). */
export const PURE: Overtone[] = [
  [1, 1, 1],
  [2, 0.08, 0.5],
];
/** A small bell's uneven overtones: for coins. */
export const BELL: Overtone[] = [
  [1, 1, 1],
  [2.76, 0.3, 0.5],
  [5.4, 0.08, 0.3],
];

/** MIDI note number to Hz (69 is the A above middle C). */
export const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** The same noise every time, so a sound never changes between two renders. */
function noise(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
}

function addNote(
  out: Float32Array,
  rate: number,
  l: Extract<Layer, { kind: "note" }>,
  seed: number
) {
  const start = Math.floor(l.at * rate);
  const strike = l.strike ?? 0.3;
  if (strike > 0) {
    const f = Math.min(l.f * 2.5, 4200);
    const knock = { at: l.at, dur: 0.012, gain: l.gain * strike, from: f, to: f, q: 0.8 };
    addNoise(out, rate, knock, (s) => Math.min(1, s * 20) * (1 - s) ** 3, seed);
  }
  const attack = Math.max(0.002, l.attack ?? 0.004);
  const glide = l.glide ?? 1;
  const glideFor = l.glideFor ?? 0.03;
  for (const [mult, gain, ringShare] of l.partials ?? MALLET) {
    if (l.f * mult > rate * 0.45) continue;
    const ring = l.ring * ringShare;
    const n = Math.floor(ring * rate);
    let phase = 0;
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / rate;
      const bend = glide === 1 ? 1 : 1 + (glide - 1) * Math.exp((-5 * t) / glideFor);
      phase += (2 * Math.PI * l.f * mult * bend) / rate;
      // swell in on a half cosine, die away to a thousandth by the end, and close on zero
      const rise = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
      const fall = Math.exp((-6.9 * t) / ring) * Math.min(1, (n - i) / (0.004 * rate));
      out[start + i] += l.gain * gain * rise * fall * Math.sin(phase);
    }
  }
}

/** Noise through a band-pass filter whose centre moves from `from` to `to`. */
function addNoise(
  out: Float32Array,
  rate: number,
  l: { at: number; dur: number; gain: number; from: number; to: number; q: number },
  shape: (share: number) => number,
  seed: number
) {
  const start = Math.floor(l.at * rate);
  const n = Math.floor(l.dur * rate);
  const next = noise(seed);
  let low = 0;
  let band = 0;
  for (let i = 0; i < n && start + i < out.length; i++) {
    const share = i / n;
    const centre = l.from * (l.to / l.from) ** share;
    const k = 2 * Math.sin((Math.PI * Math.min(centre, rate * 0.16)) / rate);
    const high = next() - low - band / l.q;
    band += k * high;
    low += k * band;
    out[start + i] += l.gain * shape(share) * band;
  }
}

/** How long a set of layers lasts, in seconds. */
export function lengthOf(layers: Layer[]): number {
  return Math.max(...layers.map((l) => l.at + (l.kind === "note" ? l.ring : l.dur)));
}

/** Linear gain for a level in decibels below full scale. */
export const fromDb = (db: number) => 10 ** (db / 20);

/**
 * The layers as samples, with the loudest one at `peakDb` (decibels below full scale). Every sound
 * is leveled this way, so how loud each is can be read from the catalog and measured from a file.
 */
export function render(layers: Layer[], rate: number, peakDb: number): Float32Array {
  const out = new Float32Array(Math.ceil((lengthOf(layers) + 0.005) * rate));
  layers.forEach((l, i) => {
    if (l.kind === "note") addNote(out, rate, l, 3 + i);
    else if (l.kind === "air")
      addNoise(out, rate, { ...l, q: l.q ?? 0.9 }, (s) => Math.sin(Math.PI * s) ** 2, 7 + i);
    else
      // swells in over its first twentieth, so even a click starts from silence
      addNoise(
        out,
        rate,
        { ...l, from: l.f, to: l.f, q: l.q ?? 1.2 },
        (s) => Math.min(1, s * 20) * (1 - s) ** 3,
        5 + i
      );
  });
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const scale = peak > 0 ? fromDb(peakDb) / peak : 0;
  for (let i = 0; i < out.length; i++) out[i] *= scale;
  return out;
}

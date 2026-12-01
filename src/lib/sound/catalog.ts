// Every sound Karman makes, in one list: what it is, when it fires, how loud, and the notes it is
// made of. The sound language (founder, 2026-11-17: "modern", "provide feedback to the user"):
//
//   One family.   A single soft mallet in C major. No second instrument, ever (2026-10-30: varied
//                 instruments "sounded like noise and made me wince").
//   Short.        A tap is under a tenth of a second, feedback under a third. Only the five real
//                 celebrations (set complete, level up, companion, exam score, a long coin payout)
//                 run longer.
//   Up is good.   Right answers and rewards rise. A miss steps down, low and soft, on sine only:
//                 never a buzzer, never a dissonance.
//   Quiet.        Taps sit about 12 dB under feedback, and nothing is leveled above -9 dB peak.
//   One a moment. A moment gets one sound. Nothing loops and nothing plays under reading.
//   Obedient.     Every sound goes through engine.ts: the Sounds switch, the three kinds in
//                 Settings, the volume, the quiz's own switch, and Reduce motion.
import { BELL, PURE, hz, type Layer } from "./dsp";

/** Which Settings switch a sound belongs to (Settings, Sounds). */
export type Kind = "taps" | "answers" | "rewards";

export interface Sound {
  /** the name on the audition page */
  label: string;
  /** when it fires, in plain words */
  when: string;
  kind: Kind;
  /** also silenced by the quiz's own Sounds switch (the More menu) */
  quiz?: boolean;
  /** belongs to a movement, so it is skipped when Reduce motion is on */
  moves?: boolean;
  /** the loudest sample, in decibels below full scale */
  peakDb: number;
  layers: Layer[];
}

type Step = [note: number, at: number, ring: number, gain?: number];
/** Mallet notes from [MIDI note, start, ring, loudness] rows. */
const notes = (steps: Step[], extra: Partial<Extract<Layer, { kind: "note" }>> = {}): Layer[] =>
  steps.map(([note, at, ring, gain = 1]) => ({
    kind: "note",
    at,
    f: hz(note),
    ring,
    gain,
    ...extra,
  }));

// C major, by MIDI number
const [C3, G3, C4, E4, G4, A4, C5, E5, G5, C6, E6, G6, C7, E7] = [
  48, 55, 60, 64, 67, 69, 72, 76, 79, 84, 88, 91, 96, 100,
];

export const SOUNDS = {
  /* ---------- taps: the page answering a finger ---------- */
  tap: {
    label: "Tap",
    when: "A button, row or switch is pressed anywhere in a portal",
    kind: "taps",
    peakDb: -24,
    layers: [
      {
        kind: "note",
        at: 0,
        f: 440,
        ring: 0.06,
        gain: 1,
        glide: 1.5,
        partials: PURE,
        strike: 0.15,
      },
    ],
  },
  tab: {
    label: "Tab change",
    when: "The student moves to another page from the menu",
    kind: "taps",
    peakDb: -22,
    layers: [
      { kind: "note", at: 0, f: hz(G4), ring: 0.07, gain: 1, glide: 1.3, partials: PURE },
      { kind: "note", at: 0.05, f: hz(C5), ring: 0.09, gain: 0.8, partials: PURE },
    ],
  },
  key: {
    label: "Number key",
    when: "A key of the quiz's own number pad is pressed (phones and iPads)",
    kind: "taps",
    quiz: true,
    peakDb: -24,
    layers: [{ kind: "click", at: 0, dur: 0.014, gain: 1, f: 2400 }],
  },
  flip: {
    label: "Card flip",
    when: "A flashcard turns over, or a Library book is touched",
    kind: "taps",
    peakDb: -26,
    layers: [{ kind: "air", at: 0, dur: 0.12, gain: 1, from: 1800, to: 3600 }],
  },
  sweep: {
    label: "Sweep",
    when: "Something large opens: a Library shelf, a reward box",
    kind: "taps",
    moves: true,
    peakDb: -24,
    layers: [{ kind: "air", at: 0, dur: 0.32, gain: 1, from: 320, to: 2600 }],
  },

  /* ---------- answers: the quiz telling the student what happened ---------- */
  pick: {
    label: "Answer picked",
    when: "An answer choice is chosen in a quiz",
    kind: "answers",
    quiz: true,
    peakDb: -22,
    layers: notes([[E5, 0, 0.09]]),
  },
  correct: {
    label: "Correct",
    when: "A right answer is graded in front of the student",
    kind: "answers",
    quiz: true,
    peakDb: -11,
    layers: notes([
      [G5, 0, 0.13],
      [C6, 0.08, 0.2],
    ]),
  },
  correctStreak: {
    label: "Correct, five in a row",
    when: "A right answer that makes five in a row",
    kind: "answers",
    quiz: true,
    peakDb: -12,
    layers: notes([
      [G5, 0, 0.12],
      [C6, 0.065, 0.14],
      [E6, 0.13, 0.16],
      [G6, 0.195, 0.3],
    ]),
  },
  wrong: {
    label: "Not quite",
    when: "A wrong answer is graded in front of the student",
    kind: "answers",
    quiz: true,
    peakDb: -16,
    layers: notes(
      [
        [E4, 0, 0.14],
        [C4, 0.11, 0.18, 0.9],
      ],
      { partials: PURE, attack: 0.012 }
    ),
  },
  timeWarning: {
    label: "Five minutes left",
    when: "A countdown reaches its last five minutes, once",
    kind: "answers",
    quiz: true,
    peakDb: -16,
    layers: notes([
      [A4, 0, 0.16],
      [A4, 0.17, 0.22, 0.8],
    ]),
  },
  examStart: {
    label: "Exam begins",
    when: "The student starts a full-length exam",
    kind: "answers",
    quiz: true,
    peakDb: -14,
    layers: notes(
      [
        [C4, 0, 0.6],
        [G4, 0, 0.55, 0.6],
        [C5, 0.02, 0.5, 0.4],
      ],
      { attack: 0.02 }
    ),
  },
  examEnd: {
    label: "Time is up",
    when: "A timed section runs out",
    kind: "answers",
    quiz: true,
    peakDb: -14,
    layers: notes(
      [
        [G4, 0, 0.3],
        [E4, 0.18, 0.3],
        [C4, 0.36, 0.55],
      ],
      { attack: 0.012 }
    ),
  },

  /* ---------- rewards: something earned or done ---------- */
  notice: {
    label: "Notice",
    when: "A small good thing: a card known, a message sent, a code accepted",
    kind: "rewards",
    peakDb: -18,
    layers: notes([[E6, 0, 0.2]]),
  },
  success: {
    label: "Done",
    when: "An action completes: homework started, a session booked, a word found",
    kind: "rewards",
    peakDb: -14,
    layers: notes([
      [C5, 0, 0.12],
      [E5, 0.07, 0.14],
      [G5, 0.14, 0.22],
    ]),
  },
  setComplete: {
    label: "Set complete",
    when: "A quiz's ending appears",
    kind: "rewards",
    quiz: true,
    peakDb: -10,
    layers: notes([
      [C5, 0, 0.18],
      [E5, 0.085, 0.18],
      [G5, 0.17, 0.2],
      [C6, 0.255, 0.65],
      [E5, 0.255, 0.6, 0.45],
      [G5, 0.255, 0.6, 0.45],
      [C4, 0.255, 0.6, 0.35],
    ]),
  },
  coin: {
    label: "Coin",
    when: "Each coin that lands in the counter, a little higher than the one before",
    kind: "rewards",
    quiz: true,
    peakDb: -16,
    layers: [
      { kind: "click", at: 0, dur: 0.008, gain: 0.5, f: 6000 },
      {
        kind: "note",
        at: 0,
        f: hz(C7),
        ring: 0.14,
        gain: 1,
        attack: 0.002,
        partials: BELL,
        strike: 0,
      },
    ],
  },
  count: {
    label: "Score counting",
    when: "An exam's score climbing, one tick per step, higher as it rises",
    kind: "rewards",
    quiz: true,
    moves: true,
    peakDb: -22,
    layers: notes([[C5, 0, 0.07]]),
  },
  streak: {
    label: "Streak",
    when: "The ending shows a streak of days kept alive",
    kind: "rewards",
    quiz: true,
    peakDb: -12,
    layers: notes([
      [C5, 0, 0.12],
      [C6, 0.09, 0.14],
      [G6, 0.18, 0.28, 0.7],
    ]),
  },
  levelUp: {
    label: "Level up",
    when: "A skill rises a level",
    kind: "rewards",
    quiz: true,
    peakDb: -9,
    layers: notes([
      [G4, 0, 0.2],
      [C5, 0.09, 0.2],
      [E5, 0.18, 0.2],
      [G5, 0.27, 0.25],
      [C6, 0.42, 0.9],
      [E6, 0.42, 0.8, 0.6],
      [G5, 0.42, 0.8, 0.5],
      [E5, 0.42, 0.8, 0.4],
      [C3, 0.42, 0.7, 0.35],
    ]),
  },
  landed: {
    label: "Exam score lands",
    when: "An exam's score stops on its final number",
    kind: "rewards",
    quiz: true,
    peakDb: -9,
    layers: [
      {
        kind: "note",
        at: 0,
        f: 55,
        ring: 0.5,
        gain: 0.6,
        glide: 2.4,
        glideFor: 0.25,
        partials: PURE,
        strike: 0,
      },
      ...notes([
        [C4, 0, 1.5, 0.5],
        [E4, 0, 1.4, 0.4],
        [G4, 0, 1.4, 0.4],
        [C5, 0, 1.3, 0.35],
      ]),
    ],
  },
  companion: {
    label: "New companion",
    when: "A new companion joins the student",
    kind: "rewards",
    quiz: true,
    peakDb: -10,
    layers: notes([
      [C5, 0, 0.3],
      [G5, 0.11, 0.3],
      [C6, 0.22, 0.4],
      [E6, 0.33, 1.1],
      [G3, 0.33, 1.0, 0.4],
    ]),
  },
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];

/**
 * A payout: `n` coins landing one after another, each a touch higher, with one brighter coin as
 * the count stops. In the spirit of a pool game's coin shower (founder, 2026-10-30), played on our
 * own bell.
 */
export function coinShower(n: number, gap = 0.05): Sound {
  const count = Math.max(1, Math.min(24, Math.round(n)));
  const layers: Layer[] = [];
  for (let i = 0; i < count; i++) {
    const at = i * gap;
    // up the C major pentatonic from C7, wrapping every five coins so it sparkles, not climbs away
    const f = hz(C7 + [0, 2, 4, 7, 9][i % 5]);
    layers.push({ kind: "click", at, dur: 0.008, gain: 0.3, f: 6000 });
    layers.push({
      kind: "note",
      at,
      f,
      ring: 0.11,
      gain: 0.55 + (0.3 * i) / count,
      attack: 0.002,
      partials: BELL,
      strike: 0,
    });
  }
  const end = count * gap + 0.02;
  layers.push({
    kind: "note",
    at: end,
    f: hz(E7),
    ring: 0.5,
    gain: 1,
    attack: 0.002,
    partials: BELL,
    strike: 0,
  });
  layers.push({ kind: "note", at: end, f: hz(C5), ring: 0.35, gain: 0.3 });
  return {
    label: "Coin payout",
    when: "A reward box pays out: coins pour into the counter",
    kind: "rewards",
    quiz: true,
    peakDb: -12,
    layers,
  };
}

/**
 * Two other takes of the five sounds heard most, for the founder to choose between on the audition
 * page (/dev/sounds). Take A is the one in SOUNDS. Once he picks, the winner moves into SOUNDS and
 * this list is deleted.
 */
export const TAKES: Record<"tap" | "correct" | "wrong" | "setComplete" | "coin", Sound[]> = {
  tap: [
    {
      ...SOUNDS.tap,
      label: "Tap B: a dry click",
      layers: [{ kind: "click", at: 0, dur: 0.012, gain: 1, f: 1800 }],
    },
    {
      ...SOUNDS.tap,
      label: "Tap C: a small high note",
      layers: notes([[C6, 0, 0.05]]),
    },
  ],
  correct: [
    {
      ...SOUNDS.correct,
      label: "Correct B: one bright strike",
      layers: notes([
        [C6, 0, 0.22],
        [E6, 0.025, 0.22, 0.8],
      ]),
    },
    {
      ...SOUNDS.correct,
      label: "Correct C: three quick steps",
      layers: notes([
        [E5, 0, 0.1],
        [G5, 0.055, 0.11],
        [C6, 0.11, 0.19],
      ]),
    },
  ],
  wrong: [
    {
      ...SOUNDS.wrong,
      label: "Not quite B: one low, soft drop",
      layers: [
        {
          kind: "note",
          at: 0,
          f: 220,
          ring: 0.24,
          gain: 1,
          attack: 0.012,
          glide: 1.18,
          glideFor: 0.09,
          partials: PURE,
        },
      ],
    },
    {
      ...SOUNDS.wrong,
      label: "Not quite C: two even knocks",
      layers: notes(
        [
          [62, 0, 0.1],
          [62, 0.1, 0.16, 0.85],
        ],
        { partials: PURE, attack: 0.01 }
      ),
    },
  ],
  setComplete: [
    {
      ...SOUNDS.setComplete,
      label: "Set complete B: two chords",
      layers: notes([
        [G4, 0, 0.26],
        [C5, 0, 0.26, 0.7],
        [E5, 0, 0.26, 0.7],
        [C5, 0.2, 0.6],
        [E5, 0.2, 0.6, 0.8],
        [G5, 0.2, 0.6, 0.8],
        [C6, 0.2, 0.65, 0.9],
      ]),
    },
    {
      ...SOUNDS.setComplete,
      peakDb: -13,
      label: "Set complete C: a run up to one held note",
      layers: notes([
        [C5, 0, 0.12],
        [72 + 2, 0.06, 0.12],
        [E5, 0.12, 0.12],
        [G5, 0.18, 0.12],
        [A4 + 12, 0.24, 0.14],
        [C6, 0.3, 0.6],
      ]),
    },
  ],
  coin: [
    {
      ...SOUNDS.coin,
      label: "Coin B: softer, rounder",
      layers: notes([[G6, 0, 0.11]]),
    },
    {
      ...SOUNDS.coin,
      label: "Coin C: two quick notes",
      layers: [
        {
          kind: "note",
          at: 0,
          f: hz(E7),
          ring: 0.06,
          gain: 0.8,
          attack: 0.002,
          partials: BELL,
          strike: 0,
        },
        {
          kind: "note",
          at: 0.04,
          f: hz(G6 + 12),
          ring: 0.13,
          gain: 1,
          attack: 0.002,
          partials: BELL,
          strike: 0,
        },
      ],
    },
  ],
};

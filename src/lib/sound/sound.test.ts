// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SOUNDS, SOUND_IDS, TAKES, coinShower } from "./catalog";
import { fromDb, lengthOf, render } from "./dsp";
import {
  outlet,
  play,
  playCoins,
  resetSoundForTests,
  setSound,
  setSoundKinds,
  setSoundVolume,
  soundLog,
} from "./engine";
import { quizSoundsEnabled, setQuizSounds } from "./quiz-switch";

const RATE = 48000;
const peakOf = (samples: Float32Array) => samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe("the instrument", () => {
  it("levels every sound, take and payout at the peak the catalog states, and never clips", () => {
    const all = [...Object.values(SOUNDS), ...Object.values(TAKES).flat(), coinShower(8)];
    for (const sound of all) {
      const samples = render(sound.layers, RATE, sound.peakDb);
      expect(samples.every(Number.isFinite), sound.label).toBe(true);
      expect(peakOf(samples), sound.label).toBeCloseTo(fromDb(sound.peakDb), 4);
      expect(sound.peakDb, sound.label).toBeLessThanOrEqual(-9);
    }
  });
  it("starts and ends every sound on silence, so nothing clicks", () => {
    for (const id of SOUND_IDS) {
      const samples = render(SOUNDS[id].layers, RATE, SOUNDS[id].peakDb);
      const edge = fromDb(SOUNDS[id].peakDb) * 0.12;
      expect(Math.abs(samples[0]), id).toBeLessThan(edge);
      expect(Math.abs(samples[samples.length - 1]), id).toBeLessThan(edge);
    }
  });
  it("renders the same samples every time", () => {
    const a = render(SOUNDS.sweep.layers, RATE, -24);
    const b = render(SOUNDS.sweep.layers, RATE, -24);
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});

describe("the sound language", () => {
  it("keeps taps under a sixth of a second and feedback under a third", () => {
    for (const id of ["tap", "tab", "key", "flip", "pick", "count"] as const)
      expect(lengthOf(SOUNDS[id].layers), id).toBeLessThanOrEqual(0.16);
    for (const id of ["correct", "wrong", "notice", "coin"] as const)
      expect(lengthOf(SOUNDS[id].layers), id).toBeLessThanOrEqual(0.3);
  });
  it("keeps a miss quieter than a right answer, and taps quieter than both", () => {
    expect(SOUNDS.wrong.peakDb).toBeLessThan(SOUNDS.correct.peakDb);
    expect(SOUNDS.tap.peakDb).toBeLessThan(SOUNDS.wrong.peakDb - 6);
  });
  it("makes a miss step down and a right answer step up", () => {
    const pitches = (id: "wrong" | "correct") =>
      SOUNDS[id].layers.flatMap((l) => (l.kind === "note" ? [l.f] : []));
    expect(pitches("wrong")[1]).toBeLessThan(pitches("wrong")[0]);
    expect(pitches("correct")[1]).toBeGreaterThan(pitches("correct")[0]);
  });
  it("says in words when every sound fires", () => {
    for (const id of SOUND_IDS) {
      expect(SOUNDS[id].label.length, id).toBeGreaterThan(2);
      expect(SOUNDS[id].when.length, id).toBeGreaterThan(10);
    }
  });
});

/* ---------- playing, against a stand-in for the browser's audio ---------- */

const started = vi.fn();
const gain = { value: 1 };
class FakeAudio {
  sampleRate = RATE;
  currentTime = 0;
  state = "running";
  destination = {};
  createGain = () => ({ gain, connect: (to: unknown) => to });
  createDynamicsCompressor = () => ({
    threshold: {},
    knee: {},
    ratio: {},
    attack: {},
    release: {},
    connect: (to: unknown) => to,
  });
  createBuffer = (_channels: number, length: number) => {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  };
  createBufferSource = () => ({ playbackRate: { value: 1 }, connect: vi.fn(), start: started });
}

let still = false;
beforeEach(() => {
  resetSoundForTests();
  started.mockClear();
  localStorage.clear();
  setQuizSounds(true);
  still = false;
  vi.stubGlobal("AudioContext", FakeAudio);
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
  vi.spyOn(performance, "now").mockImplementation(() => Date.now());
});
afterEach(() => vi.unstubAllGlobals());

describe("the engine", () => {
  it("plays a sound and keeps a note of it", () => {
    play("correct");
    expect(started).toHaveBeenCalledTimes(1);
    expect(soundLog().map((h) => h.id)).toEqual(["correct"]);
  });
  it("plays nothing at all when Sounds is off", () => {
    setSound(false);
    for (const id of SOUND_IDS) play(id);
    playCoins(8);
    expect(outlet()).toBeNull();
    expect(started).not.toHaveBeenCalled();
    expect(soundLog()).toHaveLength(0);
  });
  it("silences each kind with its own switch", () => {
    setSoundKinds({ answers: false, keys: true, rewards: true });
    play("correct");
    play("wrong");
    expect(started).not.toHaveBeenCalled();
    play("tap");
    expect(started).toHaveBeenCalledTimes(1);
    setSoundKinds({ answers: true, keys: false, rewards: false });
    play("tap");
    play("levelUp");
    playCoins(4);
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("silences the quiz's sounds with the quiz's switch, and leaves the portal's alone", () => {
    setQuizSounds(false);
    expect(quizSoundsEnabled()).toBe(false);
    expect(localStorage.getItem("karman-quiz-sounds")).toBe("off");
    for (const id of ["pick", "correct", "wrong", "key", "coin", "levelUp", "setComplete"] as const)
      play(id);
    expect(outlet()).toBeNull();
    expect(started).not.toHaveBeenCalled();
    play("tap");
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("has the quiz's sounds on by default (founder, 2026-10-27)", () => {
    localStorage.clear();
    resetSoundForTests();
    expect(quizSoundsEnabled()).toBe(true);
  });
  it("skips the sounds that belong to a movement when Reduce motion is on", () => {
    still = true;
    play("sweep");
    play("count");
    expect(outlet()).toBeNull();
    expect(started).not.toHaveBeenCalled();
    play("correct");
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("turns everything down with the volume, to nothing at zero", () => {
    setSoundVolume(70);
    play("tap");
    expect(gain.value).toBeCloseTo(1);
    setSoundVolume(0);
    expect(gain.value).toBe(0);
  });
  it("plays the same sound once when it is asked for twice in one breath", () => {
    play("setComplete");
    play("setComplete");
    expect(started).toHaveBeenCalledTimes(1);
  });
  it("never throws where there is no audio", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(() => play("correct")).not.toThrow();
    expect(started).not.toHaveBeenCalled();
  });
});

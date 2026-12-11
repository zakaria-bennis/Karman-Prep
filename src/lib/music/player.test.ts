// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FADE,
  FIRST_FADE,
  LEVEL,
  MUSIC_KEY,
  ask,
  getState,
  hush,
  resetForTests,
  sourceFor,
  toggle,
  turnOn,
} from "./player";

/** A stand-in audio element: records play and pause, and which file it was given. */
class FakeAudio {
  static made: FakeAudio[] = [];
  src = "";
  loop = false;
  preload = "";
  volume = 1;
  paused = true;
  plays = 0;
  constructor() {
    FakeAudio.made.push(this);
  }
  canPlayType(type: string) {
    return type.includes("opus") ? "maybe" : "";
  }
  play() {
    this.plays += 1;
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

/** A stand-in Web Audio graph: each gain remembers where its last ramp was headed. */
class FakeContext {
  static made = 0;
  state = "running";
  currentTime = 0;
  destination = {};
  constructor() {
    FakeContext.made += 1;
  }
  resume() {
    return Promise.resolve();
  }
  createGain() {
    const param = {
      value: 0,
      to: 0,
      cancelScheduledValues() {},
      setValueAtTime() {},
      secs: 0,
      linearRampToValueAtTime(v: number, at: number) {
        param.to = v;
        param.secs = at;
      },
    };
    return { gain: param, connect() {} };
  }
  createMediaElementSource(el: FakeAudio) {
    return {
      connect(g: { gain: { to: number; secs: number } }) {
        gains.set(el, g.gain);
      },
    };
  }
}

const gains = new Map<FakeAudio, { to: number; secs: number }>();
const track = (name: string) => FakeAudio.made.find((a) => a.src.includes(`/${name}.`));
const level = (name: string) => {
  const a = track(name);
  return a ? gains.get(a)?.to : undefined;
};
let hiddenTab = false;

beforeEach(() => {
  vi.useFakeTimers();
  FakeAudio.made = [];
  FakeContext.made = 0;
  gains.clear();
  hiddenTab = false;
  localStorage.clear();
  // most cases start from a visitor who turned the music off; the default is tested on its own
  localStorage.setItem(MUSIC_KEY, "off");
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("AudioContext", FakeContext);
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (hiddenTab ? "hidden" : "visible"),
  });
});

afterEach(() => {
  resetForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("music player", () => {
  it("is on by default, but fetches nothing until the first tap, then fades in slowly and quietly", () => {
    localStorage.clear();
    ask("arrival");
    expect(getState()).toEqual({ on: true, playing: false });
    expect(FakeAudio.made).toHaveLength(0);
    expect(FakeContext.made).toBe(0);
    window.dispatchEvent(new Event("click"));
    expect(track("arrival")?.paused).toBe(false);
    expect(getState()).toEqual({ on: true, playing: true });
    expect(level("arrival")).toBe(LEVEL);
    expect(LEVEL).toBeLessThanOrEqual(0.35);
    const a = track("arrival");
    expect(a && gains.get(a)?.secs).toBe(FIRST_FADE);
  });

  it("stays silent for a visitor who saves data until they press the speaker", () => {
    localStorage.clear();
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true },
    });
    ask("arrival");
    window.dispatchEvent(new Event("click"));
    expect(getState()).toEqual({ on: false, playing: false });
    expect(FakeAudio.made).toHaveLength(0);
    Reflect.deleteProperty(navigator, "connection");
  });

  it("stays off for a visitor who turned it off", () => {
    ask("arrival");
    window.dispatchEvent(new Event("click"));
    expect(getState()).toEqual({ on: false, playing: false });
    expect(FakeAudio.made).toHaveLength(0);
  });

  it("plays the asked track after the press, fading in, and keeps the choice", () => {
    ask("arrival");
    toggle();
    expect(getState()).toEqual({ on: true, playing: true });
    expect(track("arrival")?.paused).toBe(false);
    expect(track("arrival")?.loop).toBe(true);
    expect(level("arrival")).toBe(LEVEL);
    expect(localStorage.getItem(MUSIC_KEY)).toBe("on");
  });

  it("fades out and pauses when turned off", () => {
    ask("night");
    toggle();
    toggle();
    expect(level("night")).toBe(0);
    expect(track("night")?.paused).toBe(false);
    vi.advanceTimersByTime(FADE * 1000 + 100);
    expect(track("night")?.paused).toBe(true);
    expect(localStorage.getItem(MUSIC_KEY)).toBe("off");
    expect(getState()).toEqual({ on: false, playing: false });
  });

  it("the intro's press turns it on, and a second press leaves it on", () => {
    ask("arrival");
    turnOn();
    expect(getState()).toEqual({ on: true, playing: true });
    expect(localStorage.getItem(MUSIC_KEY)).toBe("on");
    turnOn();
    expect(getState()).toEqual({ on: true, playing: true });
    expect(FakeAudio.made).toHaveLength(1);
  });

  it("crossfades on a light and dark switch, and never leaves two tracks playing", () => {
    const giveBack = ask("night", ["night", "day"]);
    toggle();
    giveBack();
    ask("day", ["night", "day"]);
    expect(level("night")).toBe(0);
    expect(level("day")).toBe(LEVEL);
    vi.advanceTimersByTime(FADE * 1000 + 100);
    expect(track("night")?.paused).toBe(true);
    expect(track("day")?.paused).toBe(false);
  });

  it("makes one element per track however often a page asks", () => {
    toggle();
    for (let i = 0; i < 5; i += 1) ask("arrival")();
    ask("arrival");
    expect(FakeAudio.made.filter((a) => a.src.includes("arrival"))).toHaveLength(1);
  });

  it("goes quiet while a quiz is open, and comes back when it closes", () => {
    ask("night");
    toggle();
    const lift = hush();
    expect(level("night")).toBe(0);
    vi.advanceTimersByTime(FADE * 1000 + 100);
    expect(track("night")?.paused).toBe(true);
    lift();
    lift(); // a second call changes nothing
    expect(level("night")).toBe(LEVEL);
    expect(track("night")?.paused).toBe(false);
  });

  it("pauses while the tab is hidden", () => {
    ask("day");
    toggle();
    hiddenTab = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(level("day")).toBe(0);
    hiddenTab = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(level("day")).toBe(LEVEL);
  });

  it("remembers a visitor who turned it on, but waits for their first tap", () => {
    localStorage.setItem(MUSIC_KEY, "on");
    ask("arrival");
    expect(getState().on).toBe(true);
    expect(FakeAudio.made).toHaveLength(0);
    window.dispatchEvent(new Event("click"));
    expect(track("arrival")?.paused).toBe(false);
    expect(getState().playing).toBe(true);
  });

  it("stops when the page that asked for it closes", () => {
    const giveBack = ask("night");
    toggle();
    giveBack();
    expect(level("night")).toBe(0);
  });

  it("picks Opus where the browser plays it, AAC otherwise", () => {
    expect(sourceFor("night", { canPlayType: () => "probably" })).toBe("/music/night.webm");
    expect(sourceFor("night", { canPlayType: () => "" })).toBe("/music/night.m4a");
  });
});

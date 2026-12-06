// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for the three.js stage and the GSAP scene: what ready.ts does with them, not how they draw.
class Animation {
  parent: unknown;
  playing = true;
  constructor(parent: unknown) {
    this.parent = parent;
  }
  paused() {
    return !this.playing;
  }
  pause() {
    this.playing = false;
  }
  play() {
    this.playing = true;
  }
}
const globalTimeline = {};
interface FakeStage {
  renderer: { domElement: HTMLCanvasElement };
  warm: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  dispose: ReturnType<typeof vi.fn>;
}
const stages: FakeStage[] = [];
function fakeStage(): FakeStage {
  const stage = {
    renderer: { domElement: document.createElement("canvas") },
    warm: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    dispose: vi.fn(),
  };
  stages.push(stage);
  return stage;
}
let code: Promise<unknown>;
const loadSky = vi.fn(() => code);
vi.mock("./load", () => ({ loadSky: () => loadSky() }));
vi.mock("../Library", () => ({ tally: () => [1, 1, 1, 1] }));

let fail: "" | "stage" | "scene" = "";
const fakeModules = () => [
  {
    createStage: () => {
      if (fail === "stage") throw new Error("no WebGL");
      return fakeStage();
    },
  },
  {
    gsap: {
      core: { Animation },
      globalTimeline,
      context(fn: () => void) {
        fn();
        return { data: [new Animation(globalTimeline)], revert: vi.fn() };
      },
    },
  },
  {
    build: () => {
      if (fail === "scene") throw new Error("a broken scene");
      return { hover() {}, choose() {} };
    },
  },
];

type Ready = typeof import("./ready");
let ready: Ready;
let hold: typeof import("@/lib/flight/hold");
let switches: typeof import("./skyAhead");
/* the screen matches the phone's media query */
let phone = true;
const math = [{ name: "Algebra", skills: [] }] as never;
/* every keepSky is stopped after its test: its listeners are on the one document all tests share */
const stops: (() => void)[] = [];
const keep = (still: boolean, wanted: boolean) => {
  const stop = ready.keepSky(math, still, wanted);
  stops.push(stop);
  return stop;
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 16));
  vi.resetModules();
  vi.stubGlobal("matchMedia", (media: string) => ({ media, matches: phone }));
  stages.length = 0;
  fail = "";
  phone = true;
  code = Promise.resolve(fakeModules());
  ready = await import("./ready");
  hold = await import("@/lib/flight/hold");
  switches = await import("./skyAhead");
  document.body.innerHTML =
    '<nav data-bar><button id="bar">Mistakes</button></nav><main><button id="skill">Words in context</button><p id="text">A line</p></main>';
});
afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const built = () => vi.advanceTimersByTimeAsync(200);
const tap = (id: string) => document.getElementById(id)!.click();

describe("a press on the Library", () => {
  it("keeps the page on screen until the sky is drawn, then shows it once", async () => {
    const show = vi.fn();
    ready.whenReady({ math, still: false }, show);
    expect(show).not.toHaveBeenCalled();
    await built();
    expect(show).toHaveBeenCalledTimes(1);
    expect(stages[0].warm).toHaveBeenCalled();
    expect(ready.takeSky(false)?.stage).toBe(stages[0]);
  });

  it("shows anyway after the time limit, and the sky still arrives for the Library", async () => {
    let arrive = (_: unknown) => {};
    code = new Promise((go) => (arrive = go));
    const show = vi.fn();
    ready.whenReady({ math, still: false }, show);
    await vi.advanceTimersByTimeAsync(ready.LIMIT - 1);
    expect(show).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(show).toHaveBeenCalledTimes(1);
    arrive(fakeModules());
    await built();
    expect(ready.takeSky(false)).not.toBeNull();
  });

  it("gives way to a second press on the bar", async () => {
    const library = vi.fn();
    const rewards = vi.fn();
    ready.whenReady({ math, still: false }, library);
    ready.whenReady(null, rewards);
    expect(rewards).toHaveBeenCalledTimes(1);
    await built();
    await vi.advanceTimersByTimeAsync(ready.LIMIT);
    expect(library).not.toHaveBeenCalled();
  });

  it("gives way to a tap on any other control, which is never undone", async () => {
    const show = vi.fn();
    const cancelled = vi.fn();
    ready.whenReady({ math, still: false }, show, cancelled);
    tap("text"); // not a control: the press still stands
    tap("bar"); // the bar's own presses go through go()
    expect(cancelled).not.toHaveBeenCalled();
    tap("skill");
    expect(cancelled).toHaveBeenCalledTimes(1);
    await built();
    await vi.advanceTimersByTimeAsync(ready.LIMIT);
    expect(show).not.toHaveBeenCalled();
    tap("skill"); // the watch is gone
    expect(cancelled).toHaveBeenCalledTimes(1);
  });

  it("lets go of a sky no one took, and of one that left the page", async () => {
    ready.whenReady({ math, still: false }, () => {});
    await built();
    await vi.advanceTimersByTimeAsync(5000);
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);

    ready.whenReady({ math, still: false }, () => {});
    await built();
    const sky = ready.takeSky(false)!;
    sky.play();
    ready.putBack(sky, false);
    expect(stages[1].stop).toHaveBeenCalled();
    expect(stages[1].dispose).not.toHaveBeenCalled(); // not before the next page has painted
    await vi.advanceTimersByTimeAsync(20);
    expect(stages[1].dispose).toHaveBeenCalledTimes(1);
  });

  it("keeps an untouched sky a moment for React to mount the Library again, then lets it go", async () => {
    ready.whenReady({ math, still: false }, () => {});
    await built();
    const sky = ready.takeSky(false)!;
    sky.play();
    ready.putBack(sky, true);
    expect(ready.takeSky(false)).toBe(sky);
    ready.putBack(sky, true);
    await vi.advanceTimersByTimeAsync(1);
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    expect(stages).toHaveLength(1);
  });
});

describe("the sky built ahead", () => {
  const settle = () => vi.advanceTimersByTimeAsync(1500 + 1000 + 200);
  beforeEach(() => {
    switches.SKY_AHEAD.on = true;
  });

  it("is built after the first screen, kept, and shown at once on a press", async () => {
    const stop = keep(false, true);
    expect(stages).toHaveLength(0);
    await settle();
    expect(stages).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(stages[0].dispose).not.toHaveBeenCalled();
    const show = vi.fn();
    ready.whenReady({ math, still: false }, show);
    await vi.advanceTimersByTimeAsync(0);
    expect(show).toHaveBeenCalledTimes(1);
    expect(stages).toHaveLength(1);
    stop();
  });

  it("is never built under reduced motion", async () => {
    keep(true, true);
    await settle();
    expect(stages).toHaveLength(0);
  });

  it("is given back when a quiz's world comes up, and built again when it goes", async () => {
    keep(false, true);
    await settle();
    const gone = hold.show({}, "front");
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    await settle();
    expect(stages).toHaveLength(1);
    gone();
    await settle();
    expect(stages).toHaveLength(2);
  });

  it("is given back when the tab is hidden", async () => {
    keep(false, true);
    await settle();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
  });

  it("stops being built when the browser takes a context back", async () => {
    keep(false, true);
    await settle();
    stages[0].renderer.domElement.dispatchEvent(new Event("webglcontextlost"));
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    await settle();
    await settle();
    expect(stages).toHaveLength(1);
  });

  it("builds one sky at most, and the next only once the shown one has gone", async () => {
    keep(false, true);
    await settle();
    ready.whenReady({ math, still: false }, () => {});
    await built();
    const sky = ready.takeSky(false)!;
    sky.play();
    await settle();
    expect(stages).toHaveLength(1);
    ready.putBack(sky, false);
    await settle();
    expect(stages).toHaveLength(2);
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
  });

  it("is let go when the portal closes", async () => {
    const stop = keep(false, true);
    await settle();
    stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
  });

  it("is never built on a desktop or a tablet, nor while the welcome is up", async () => {
    phone = false;
    keep(false, true);
    await settle();
    phone = true;
    keep(false, false);
    await settle();
    expect(stages).toHaveLength(0);
  });

  it("is never built under Save-Data", async () => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
      configurable: true,
    });
    try {
      keep(false, true);
      await settle();
      expect(stages).toHaveLength(0);
    } finally {
      delete (navigator as { connection?: unknown }).connection;
    }
  });

  it("is given back while the page is pinched bigger, and built again when it is not", async () => {
    const view = Object.assign(new EventTarget(), { width: 400 });
    vi.stubGlobal("visualViewport", view);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(400);
    keep(false, true);
    await settle();
    expect(stages).toHaveLength(1);
    view.width = 200;
    view.dispatchEvent(new Event("resize"));
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    await settle();
    expect(stages).toHaveLength(1);
    view.width = 400;
    view.dispatchEvent(new Event("resize"));
    await settle();
    expect(stages).toHaveLength(2);
    expect(stages[1].dispose).not.toHaveBeenCalled();
  });

  it("is built again when the tab is visible again, and not kept if it was done while hidden", async () => {
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    keep(false, true);
    await settle();
    hidden.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(1000); // its build has begun
    hidden.mockReturnValue("hidden"); // and the tab goes away before it ends
    await built();
    expect(stages).toHaveLength(2);
    expect(stages[1].dispose).toHaveBeenCalledTimes(1); // let go at once, not after a while
    hidden.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(stages).toHaveLength(3);
    expect(stages[2].dispose).not.toHaveBeenCalled();
  });

  it("keeps a sky a press made while the tab was hidden, once it is visible again", async () => {
    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    keep(false, true);
    ready.whenReady({ math, still: false }, () => {});
    await built();
    expect(stages).toHaveLength(1);
    hidden.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(stages[0].dispose).not.toHaveBeenCalled();
    expect(stages).toHaveLength(1);
  });

  it("lets go of a stage whose scene failed, and builds no more ahead", async () => {
    fail = "scene";
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    keep(false, true);
    await settle();
    expect(stages).toHaveLength(1);
    expect(stages[0].dispose).toHaveBeenCalledTimes(1);
    fail = "";
    await settle();
    await settle();
    expect(stages).toHaveLength(1);
    expect(errors).not.toHaveBeenCalled();
  });

  it("builds no more ahead on a browser that cannot draw WebGL", async () => {
    fail = "stage";
    keep(false, true);
    await settle();
    fail = "";
    await settle();
    await settle();
    expect(stages).toHaveLength(0);
  });
});

describe("the switch", () => {
  const settle = () => vi.advanceTimersByTimeAsync(1500 + 1000 + 200);

  it("is off: nothing is built ahead, and a press builds and enters as before", async () => {
    expect(switches.SKY_AHEAD.on).toBe(false);
    keep(false, true);
    await settle();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(stages).toHaveLength(0);
    const show = vi.fn();
    ready.whenReady({ math, still: false }, show);
    await built();
    expect(show).toHaveBeenCalledTimes(1);
    expect(ready.hasSky(false)).toBe(false); // LibraryHero then fades the canvas in, as on main
    expect(ready.takeSky(false)?.ahead).toBe(false);
  });

  it("is turned on for one visit with ?sky=ahead in the address", async () => {
    history.replaceState(null, "", "/dashboard/student?sky=ahead");
    keep(false, true);
    await settle();
    expect(stages).toHaveLength(1);
    expect(ready.hasSky(false)).toBe(true);
  });
});

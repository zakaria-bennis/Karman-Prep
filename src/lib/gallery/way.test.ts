// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WORKS } from "./plan";
import { WAY_BOOT, WAY_PLACE, pageAbove, startWay } from "./way";

const fall = vi.fn(async (..._: unknown[]) => "data:hall");
const dispose = vi.fn();
let drawn = true;
const made = vi.fn();
vi.mock("./ride", () => ({
  Ride: { ready: async () => (made(), drawn ? { fall, dispose } : null) },
}));

/* the page's own movement is the browser's: here it only has to begin before the hall is asked for */
const lifted = vi.fn();
vi.mock("./lift", () => ({
  Lift: class {
    constructor(ks: HTMLElement) {
      lifted(ks);
    }
    dispose() {}
  },
}));

const page = (path: string) => {
  history.replaceState(null, "", path);
  document.body.innerHTML =
    '<div id="ks"><script>1</script><a href="/research#mixed">The research</a></div>';
  return document.getElementById("ks")!;
};
const boot = (path: string, kept: Record<string, string> = {}) => {
  const ks = page(path);
  for (const [k, v] of Object.entries(kept)) sessionStorage.setItem(k, v);
  new Function(WAY_BOOT)();
  return ks.dataset.way;
};
const note = (age = 0) => ({ "karman-way": JSON.stringify({ at: Date.now() - age }) });
const left = { "karman-way-from": JSON.stringify({ path: "/about", y: 1200 }) };

describe("the way into the museum and back", () => {
  let still = false;
  let ac = new AbortController();
  /** Tells whoever watches the page that it changed its height. */
  let grown: (() => void)[] = [];
  beforeEach(() => {
    vi.useFakeTimers();
    still = false;
    drawn = true;
    ac = new AbortController();
    sessionStorage.clear();
    localStorage.clear();
    fall.mockClear();
    dispose.mockClear();
    lifted.mockClear();
    made.mockClear();
    vi.stubGlobal("matchMedia", () => ({ matches: still }));
    vi.stubGlobal("scrollTo", vi.fn());
    vi.stubGlobal("scrollBy", vi.fn());
    grown = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private tell: () => void) {
          grown.push(tell);
        }
        observe() {}
        disconnect() {
          grown = grown.filter((t) => t !== this.tell);
        }
      }
    );
  });
  afterEach(() => {
    ac.abort();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("carries on only on the page the move is for, once, and not from an old visit", () => {
    const hall = { "karman-way-hall": "data:hall" };
    expect(boot("/research", { ...note(), ...hall })).toBe("in");
    expect(boot("/research")).toBeUndefined();
    expect(boot("/research", { ...note(20000), ...hall })).toBeUndefined();
    sessionStorage.clear();
    expect(boot("/research", note())).toBeUndefined();
    expect(boot("/about", { ...note(), ...left })).toBe("back");
    expect(boot("/pricing", { ...note(), ...left })).toBeUndefined();
  });

  it("finds the same place with the browser's own Back button, but only straight from the museum", () => {
    const back = vi
      .spyOn(performance, "getEntriesByType")
      .mockReturnValue([{ type: "back_forward" } as unknown as PerformanceEntry]);
    expect(boot("/about", left)).toBe("back");
    startWay(document.getElementById("ks")!, ac.signal);
    expect(scrollTo).toHaveBeenCalledWith({ top: 1200, behavior: "instant" });
    /* used up: a later Back to the same page is an ordinary one */
    expect(boot("/about")).toBeUndefined();
    back.mockRestore();
  });

  it("puts the link they pressed back where it stood, and keeps it there until they scroll", () => {
    const from = { path: "/about", y: 1200, nth: 0, top: 377 };
    boot("/about", { ...note(), "karman-way-from": JSON.stringify(from) });
    const ks = document.getElementById("ks")!;
    ks.innerHTML = '<a href="/research">menu</a><main><a href="/research">The research</a></main>';
    let top = 130;
    ks.querySelector("main a")!.getBoundingClientRect = () => ({ top }) as DOMRect;
    new Function(WAY_PLACE)();
    expect(scrollBy).toHaveBeenCalledWith({ top: -247, behavior: "instant" });
    startWay(ks, ac.signal);
    /* the page above it grows as its scripts start */
    top = 477;
    grown.forEach((tell) => tell());
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 100, behavior: "instant" });
    dispatchEvent(new Event("wheel"));
    expect(grown).toEqual([]);
  });

  it("shows at once what had already come into view", () => {
    boot("/about", { ...note(), ...left });
    const ks = document.getElementById("ks")!;
    ks.insertAdjacentHTML("beforeend", '<p class="rv"></p>');
    new Function(WAY_PLACE)();
    expect(scrollTo).toHaveBeenCalledWith({ top: 1200, behavior: "instant" });
    expect(ks.querySelector(".rv")!.className).toBe("rv on");
  });

  it("shows the landscape they left by night too, not the valley's own photograph", () => {
    const read = (f: string) => readFileSync(join(process.cwd(), "src", f), "utf8");
    /* classes and attributes: the photograph's rule has three, so three would leave it to the order the files load in */
    const weight = (rule: string) => rule.match(/[.[][a-z]/g)!.length;
    const kept = /\n(\.ks.*) \{\n {2}background-image: var\(--way-still\)/;
    const night = /\n:global\((.*)\) \.stage \{/;
    const mine = kept.exec(read("app/(site)/styles/way.css"))![1];
    const its = night.exec(read("components/site/SiteValley.module.css"))![1];
    expect(weight(mine)).toBeGreaterThan(weight(its) + 1);
  });

  it("never holds a page on a picture for good", () => {
    expect(boot("/about", { ...note(), ...left })).toBe("back");
    vi.advanceTimersByTime(9001);
    expect(document.getElementById("ks")!.dataset.way).toBeUndefined();
  });

  const press = (ks: HTMLElement, more: MouseEventInit = {}) => {
    const e = new MouseEvent("click", { bubbles: true, cancelable: true, ...more });
    ks.querySelector("a")!.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it("drops the visitor on a plain press, and leaves a new tab and less motion alone", async () => {
    const ks = page("/about");
    startWay(ks, ac.signal);
    expect(press(ks, { metaKey: true })).toBe(false);
    still = true;
    expect(press(ks)).toBe(false);
    expect(ks.dataset.way).toBeUndefined();
    still = false;
    expect(press(ks)).toBe(true);
    /* it answers before anything has loaded, and a second press changes nothing */
    expect(lifted).toHaveBeenCalledTimes(1);
    expect(press(ks)).toBe(true);
    expect(lifted).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(40);
    expect(ks.dataset.way).toBe("fall");
    expect(fall).toHaveBeenCalledTimes(1);
    expect(fall.mock.calls[0]).toEqual([WORKS.indexOf("mixed") + 1, expect.anything()]);
    expect(sessionStorage.getItem("karman-way-hall")).toBe("data:hall");
    /* kept by the browser for the way back: as it was before the press */
    dispatchEvent(new Event("pagehide"));
    expect(ks.dataset.way).toBeUndefined();
  });

  describe("makes the hall ready", () => {
    let sees = (_: boolean) => {};
    const open = (html: string) => {
      const ks = page("/");
      ks.innerHTML = html;
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(tell: (e: unknown[]) => void) {
            sees = (isIntersecting) => tell([{ target: ks.querySelector("a"), isIntersecting }]);
          }
          observe() {}
          disconnect() {}
        }
      );
      startWay(ks, ac.signal);
      return ks;
    };
    const link = '<a href="/research">The research</a>';
    /** The page scrolls for this long. */
    const scrolls = async (ms: number) => {
      for (let t = 0; t < ms; t += 50) {
        dispatchEvent(new Event("scroll"));
        await vi.advanceTimersByTimeAsync(50);
      }
    };

    it("for a link in view, once the page stands still", async () => {
      open(`<main>${link}</main>`);
      sees(true);
      await scrolls(2000);
      expect(made).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(700);
      expect(made).toHaveBeenCalledOnce();
    });

    it("in the footer only when the word on the lake stands, or does not come", async () => {
      const ks = open(`<footer class="ft">${link}</footer>`);
      ks.dataset.lake = "up";
      sees(true);
      await scrolls(300);
      await vi.advanceTimersByTimeAsync(2500);
      expect(made).not.toHaveBeenCalled();
      ks.dataset.word = "up";
      await vi.advanceTimersByTimeAsync(400);
      expect(made).toHaveBeenCalledOnce();
    });

    it("in the footer after a while, when the word never stands", async () => {
      const ks = open(`<footer class="ft">${link}</footer>`);
      ks.dataset.lake = "wait";
      sees(true);
      await scrolls(100);
      await vi.advanceTimersByTimeAsync(5000);
      expect(made).toHaveBeenCalledOnce();
    });

    it("at once for a mouse over it or a finger on it", async () => {
      for (const type of ["pointerover", "touchstart"]) {
        made.mockClear();
        ac.abort();
        ac = new AbortController();
        const ks = open(`<footer class="ft">${link}</footer>`);
        ks.dataset.lake = "up";
        ks.querySelector("a")!.dispatchEvent(new Event(type, { bubbles: true }));
        await vi.advanceTimersByTimeAsync(10);
        expect(made).toHaveBeenCalledOnce();
      }
    });
  });

  it("changes the page the ordinary way where the hall cannot be drawn", async () => {
    drawn = false;
    const ks = page("/about");
    startWay(ks, ac.signal);
    press(ks);
    await vi.advanceTimersByTimeAsync(40);
    expect(fall).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("karman-way")).toBeNull();
  });

  it("keeps the page above the hall without its scripts, for one who came from it", async () => {
    let ks = page("/about");
    startWay(ks, ac.signal);
    press(ks);
    await vi.advanceTimersByTimeAsync(40);
    ks = page("/research");
    const frame = pageAbove(ks, true).querySelector("iframe")!;
    expect(frame.srcdoc).toContain("The research");
    expect(frame.srcdoc).not.toContain("<script");
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(pageAbove(ks, false).querySelector("iframe")).toBeNull();
  });
});

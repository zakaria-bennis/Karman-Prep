// @vitest-environment jsdom
import { typedFor } from "@/lib/quiz/calculator-trail";
import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi, type Mock } from "vitest";
import { reportCalculatorError } from "@/components/calculator/report-error";
import { DEFAULT_SETTINGS } from "@/lib/calculator/core/api/types";
import { PREFERENCE_KEYS, preferencesOf } from "../calculator-window-store";
import { CALCULATOR_BUILD } from "../styles/generated";
import { KEPT_KEY, SAVED_KEY, keptShelf, savedShelf } from "./calculator-memory";
import {
  KEPT_LIMIT,
  isUntouched,
  keptCalculator,
  mountQuizCalculator,
  type QuizMountOptions,
} from "./quiz-host";

type Fn = Mock<(...args: unknown[]) => unknown>;
const h = vi.hoisted(() => ({
  ctor: null as unknown as Mock<
    (
      element: HTMLElement,
      options: { reducedMotion?: boolean; onError: (error: Error) => void },
      hooks: { chromeSlot?: HTMLElement }
    ) => void
  >,
  instance: null as unknown as Record<string, Fn>,
  lastRow: null as string | null,
  unexpose: null as unknown as Fn,
  unobserve: null as unknown as Fn,
  settings: {} as Record<string, unknown>,
  throwSettings: false,
  throwState: false,
  state: { expressions: [] } as Record<string, unknown>,
}));

vi.mock("../KarmanCalculator", async () => {
  const { vi: v } = await import("vitest");
  h.ctor = v.fn();
  class KarmanCalculator {
    engine = { engine: true };
    focusExpression = v.fn();
    activateExpression = v.fn();
    focusBoundary = v.fn();
    updateSettings = v.fn(() => {
      if (h.throwSettings) throw new Error("invalid");
    });
    reflow = v.fn();
    destroy = v.fn();
    getExpressions = v.fn(() => [{ id: "1" }, { id: "2" }]);
    getState = v.fn(() => h.state);
    setState = v.fn(() => {
      if (h.throwState) throw new Error("invalid state");
    });
    observe = v.fn(() => h.unobserve);
    observeEvent = v.fn(() => () => {});
    get settings() {
      return h.settings;
    }
    constructor(...args: unknown[]) {
      h.ctor(...(args as Parameters<typeof h.ctor>));
      h.instance = this as unknown as Record<string, Fn>;
    }
  }
  return { KarmanCalculator, lastFocusedRow: () => h.lastRow };
});

vi.mock("@/components/calculator/report-error", () => ({
  reportCalculatorError: vi.fn(),
}));

vi.mock("../ui/hooks/dev-hooks", async () => {
  const { vi: v } = await import("vitest");
  h.unexpose = v.fn();
  return { exposeEngineForTests: v.fn(() => h.unexpose) };
});

beforeEach(() => {
  vi.clearAllMocks();
  h.lastRow = null;
  h.unobserve = vi.fn();
  h.throwSettings = false;
  h.throwState = false;
  h.settings = { ...DEFAULT_SETTINGS, angleMode: "degrees", reducedMotion: true };
  h.state = { expressions: [] };
  sessionStorage.clear();
  localStorage.clear();
  keptShelf.refresh();
  savedShelf.refresh();
});

function opts(o: Partial<QuizMountOptions> = {}): QuizMountOptions {
  return {
    element: document.createElement("div"),
    frame: document.createElement("div"),
    chromeSlot: document.createElement("div"),
    reducedMotion: false,
    announceReset: false,
    ...o,
  };
}

const SOURCE = () => readFileSync("src/components/calculator/host/quiz-host.ts", "utf8");

it("AR-57 the quiz host reports calculator errors with CALCULATOR_BUILD", () => {
  const o = opts();
  mountQuizCalculator(o);
  const [element, options, hooks] = h.ctor.mock.calls[0];
  const error = new Error("boom");
  options.onError(error);
  expect(reportCalculatorError).toHaveBeenCalledWith(error, CALCULATOR_BUILD);
  expect([element, hooks.chromeSlot]).toEqual([o.element, o.chromeSlot]);
});

it("AN-13 reducedMotion is passed at construction and setReducedMotion updates the setting live", () => {
  const handle = mountQuizCalculator(opts({ reducedMotion: true }));
  expect(h.ctor.mock.calls[0][1].reducedMotion).toBe(true);
  handle.setReducedMotion(false);
  expect(h.instance.updateSettings).toHaveBeenCalledWith({ reducedMotion: false });
});

it("AR-35 the quiz host uses only the public API, focusBoundary and the recorded internal channels (Decision 6)", () => {
  const allowed = [
    "engine",
    "focusExpression",
    "activateExpression",
    "getExpressions",
    "getState",
    "setState",
    "updateSettings",
    "observe",
    "observeEvent",
    "settings",
    "focusBoundary",
    "reflow",
    "destroy",
  ];
  expect(
    [...SOURCE().matchAll(/calculator\.(\w+)/g)]
      .map((m) => m[1])
      .filter((n) => !allowed.includes(n))
  ).toEqual([]);
  expect(SOURCE()).toMatch(
    /^import \{ KarmanCalculator, lastFocusedRow \} from "\.\.\/KarmanCalculator";$/m
  );
});

it("AR-28 Tab past the end wraps to the title bar while it shows, else to the calculator's first element", () => {
  const o = opts();
  o.frame.innerHTML =
    '<div data-calculator-titlebar><button aria-label="Close calculator"></button></div>';
  document.body.append(o.frame);
  const close = o.frame.querySelector("button")!;
  const handle = mountQuizCalculator(o);
  handle.focusBoundary("first"); // hidden (jsdom lays nothing out): the calculator's first element
  expect(h.instance.focusBoundary).toHaveBeenLastCalledWith("first");
  close.getClientRects = () => [{}] as unknown as DOMRectList;
  h.instance.focusBoundary.mockClear();
  handle.focusBoundary("first");
  expect(close).toHaveFocus();
  expect(h.instance.focusBoundary).not.toHaveBeenCalled();
  handle.focusBoundary("last");
  expect(h.instance.focusBoundary).toHaveBeenLastCalledWith("last");
  o.frame.remove();
});

it("AR-60 the quiz handle's destroy is idempotent and clears the test global", () => {
  const handle = mountQuizCalculator(opts());
  handle.destroy();
  handle.destroy();
  expect([h.instance.destroy.mock.calls.length, h.unexpose.mock.calls.length]).toEqual([1, 1]);
});

it("KB-4 focusOnOpen for mouse or keyboard focuses the last focused row, else row 1", () => {
  const handle = mountQuizCalculator(opts());
  handle.focusOnOpen("mouse");
  expect(h.instance.focusExpression).toHaveBeenLastCalledWith("1");
  h.lastRow = "2";
  handle.focusOnOpen("keyboard");
  expect(h.instance.focusExpression).toHaveBeenLastCalledWith("2");
});

it("AR-39 quiz-host imports no font stylesheet: the math uses the system Times stack", () => {
  expect(SOURCE()).not.toMatch(/katex/i);
});

it("KB-4 focusOnOpen('touch') activates the last focused row and focuses the frame (OI-7)", () => {
  const o = opts();
  const focus = vi.spyOn(o.frame, "focus");
  h.lastRow = "2";
  mountQuizCalculator(o).focusOnOpen("touch");
  expect(h.instance.activateExpression).toHaveBeenCalledWith("2");
  expect(h.instance.focusExpression).not.toHaveBeenCalled();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
});

it("the previous question's settings are applied at mount; changes and destroy report them back (owner, 2026-10-21)", () => {
  const carried = preferencesOf({ ...DEFAULT_SETTINGS, angleMode: "degrees", keypad: true });
  const onPreferences = vi.fn();
  const handle = mountQuizCalculator(opts({ preferences: carried, onPreferences }));
  expect(h.instance.updateSettings).toHaveBeenCalledWith(carried);
  const [[name, callback]] = h.instance.observe.mock.calls as [[string, () => void]];
  expect(name).toBe("settings");
  callback();
  const reported = onPreferences.mock.calls[0][0];
  expect(Object.keys(reported).sort()).toEqual([...PREFERENCE_KEYS].sort());
  expect(reported).toMatchObject({ angleMode: "degrees" });
  expect(reported).not.toHaveProperty("reducedMotion");
  handle.destroy();
  expect(onPreferences).toHaveBeenCalledTimes(2);
  expect(h.unobserve).toHaveBeenCalledTimes(1);
});

it("a first calculator (no carried settings) keeps the defaults, and a malformed carry is reported, not thrown", () => {
  mountQuizCalculator(opts());
  expect(h.instance.updateSettings).not.toHaveBeenCalled();
  h.throwSettings = true;
  const bad = { angleMode: "gradians" } as unknown as ReturnType<typeof preferencesOf>;
  expect(() => mountQuizCalculator(opts({ preferences: bad }))).not.toThrow();
  expect(reportCalculatorError).toHaveBeenCalledTimes(1);
});

const AXES = {
  xAxis: { show: true, label: "time", step: 2 },
  yAxis: { show: true, label: "h", step: null },
};
const WORK = { expressions: [{ id: "1", latex: "y=2x" }], settings: AXES };

it("every question keeps its calculator: kept on destroy, back on the next visit, before the carried settings (founder, 2026-12-01)", () => {
  const live = { current: { memory: "run:q3" } };
  h.state = WORK;
  mountQuizCalculator(opts({ live })).destroy();
  expect(keptCalculator("run:q3")).toEqual(WORK);
  // it is in the tab's storage, so a reload finds it; nothing went to the bookmark shelf
  expect(sessionStorage.getItem(KEPT_KEY)).toContain("y=2x");
  expect(localStorage.getItem(SAVED_KEY)).toBeNull();
  const carried = preferencesOf({ ...DEFAULT_SETTINGS, angleMode: "degrees" });
  mountQuizCalculator(opts({ live, preferences: carried, announceReset: true }));
  expect(h.instance.setState).toHaveBeenCalledWith(WORK);
  // the student's latest settings are applied after the kept state, so they win
  expect(h.instance.setState.mock.invocationCallOrder[0]).toBeLessThan(
    h.instance.updateSettings.mock.invocationCallOrder[0]
  );
  // its own axis labels and steps stay; whether an axis shows is the student's latest choice
  expect(h.instance.updateSettings).toHaveBeenCalledWith({
    ...carried,
    xAxis: { show: carried.xAxis.show, label: "time", step: 2 },
    yAxis: { show: carried.yAxis.show, label: "h", step: null },
  });
  // a kept calculator coming back is not announced as cleared (OI-3)
  expect(h.ctor.mock.lastCall?.[2]).toMatchObject({ announceResetOnMount: false });
});

it("what is typed is remembered after it is deleted, for the check of the student's work (founder, 2026-12-24)", () => {
  vi.useFakeTimers();
  const handle = mountQuizCalculator(opts({ live: { current: { memory: "run:q9" } } }));
  const [[event, changed]] = h.instance.observeEvent.mock.calls as [[string, () => void]];
  expect(event).toBe("change");
  h.instance.getExpressions.mockReturnValue([{ id: "1", latex: "4x+6=22" }]);
  changed();
  vi.advanceTimersByTime(700);
  h.instance.getExpressions.mockReturnValue([{ id: "1", latex: "" }]);
  changed();
  handle.destroy(); // left before the pause is over
  vi.useRealTimers();
  expect(typedFor("run:q9")).toEqual([{ math: "4x+6=22", gone: true }]);
});

it("another question starts clean, and so does a host that gives no key (AR-58)", () => {
  h.state = WORK;
  mountQuizCalculator(opts({ live: { current: { memory: "run:q3" } } })).destroy();
  mountQuizCalculator(opts({ live: { current: { memory: "run:q4" } }, announceReset: true }));
  expect(h.instance.setState).not.toHaveBeenCalled();
  expect(h.ctor.mock.lastCall?.[2]).toMatchObject({ announceResetOnMount: true });
  mountQuizCalculator(opts()).destroy();
  mountQuizCalculator(opts());
  expect(h.instance.setState).not.toHaveBeenCalled();
});

it("a bookmarked question's calculator is kept with the bookmark, by question id, and comes back in a later attempt", () => {
  h.state = WORK;
  const live = { current: { memory: "run:q7", saved: false } };
  const first = mountQuizCalculator(opts({ live }));
  live.current.saved = true; // bookmarked while the calculator was in use
  first.destroy();
  savedShelf.refresh();
  expect(savedShelf.get("q7")).toEqual(WORK);
  // another attempt, another tab: the tab's shelf has nothing, the bookmark's has it
  sessionStorage.clear();
  keptShelf.refresh();
  mountQuizCalculator(opts({ live: { current: { memory: "later:q7", saved: true } } }));
  expect(h.instance.setState).toHaveBeenCalledWith(WORK);
  // not bookmarked there: clean
  mountQuizCalculator(opts({ live: { current: { memory: "other:q7", saved: false } } }));
  expect(h.instance.setState).not.toHaveBeenCalled();
});

it("taking the bookmark off, or clearing the calculator, drops what was saved", () => {
  h.state = WORK;
  mountQuizCalculator(opts({ live: { current: { memory: "run:q8", saved: true } } })).destroy();
  expect(savedShelf.has("q8")).toBe(true);
  mountQuizCalculator(opts({ live: { current: { memory: "run:q8", saved: false } } })).destroy();
  expect(savedShelf.has("q8")).toBe(false);
  expect(keptCalculator("run:q8")).toEqual(WORK);
  h.state = { expressions: [{ id: "1", latex: "" }] };
  mountQuizCalculator(opts({ live: { current: { memory: "run:q8", saved: true } } })).destroy();
  expect(keptCalculator("run:q8")).toBeUndefined();
  expect(isUntouched({ expressions: [{ id: "1", type: "table" }] } as never)).toBe(false);
});

it("the calculator is kept when the page is hidden, since a reload never runs destroy", () => {
  h.state = WORK;
  const handle = mountQuizCalculator(opts({ live: { current: { memory: "run:q9" } } }));
  expect(keptCalculator("run:q9")).toBeUndefined();
  window.dispatchEvent(new Event("pagehide"));
  expect(keptCalculator("run:q9")).toEqual(WORK);
  handle.destroy();
  h.instance.getState.mockClear();
  window.dispatchEvent(new Event("pagehide"));
  expect(h.instance.getState).not.toHaveBeenCalled();
});

it("a kept state that no longer loads is reported and the calculator starts clean; the tab keeps at most KEPT_LIMIT", () => {
  h.state = WORK;
  const live = (memory: string) => ({ current: { memory } });
  mountQuizCalculator(opts({ live: live("run:bad") })).destroy();
  h.throwState = true;
  expect(() => mountQuizCalculator(opts({ live: live("run:bad") }))).not.toThrow();
  expect(reportCalculatorError).toHaveBeenCalledTimes(1);
  h.throwState = false;
  for (let i = 0; i <= KEPT_LIMIT; i++)
    mountQuizCalculator(opts({ live: live(`run:${i}`) })).destroy();
  expect(keptCalculator("run:bad")).toBeUndefined();
  expect(keptCalculator("run:0")).toBeUndefined();
  expect(keptCalculator(`run:${KEPT_LIMIT}`)).toBeDefined();
});

// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { PortalDataProvider } from "../portalData";
import { FreeDay } from "./FreeDay";
import { poseAt, sparksOf, stageOf } from "./freeDayScene";
import { CATCHES, SAFE, fuelAt, glowAt } from "./freeDayTime";
import film from "./relight.json";
import { useFreeDay } from "./useFreeDay";
import { leaveScreen, takeScreen } from "../play/quizUp";
import { KEPT_KEY, firstLook, resetFirstLook, sayLooked } from "../play/resumeLook";
import { useScreenClear } from "../tour/tourStore";

const saved = vi.fn(async () => ({ ok: true }));
vi.mock("@/lib/portal/free-day-actions", () => ({ actionFreeDayShown: () => saved() }));
// motion off: it opens on the flame and the words
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("next/dynamic", () => ({
  default: () =>
    function Now(props: Parameters<typeof FreeDay>[0]) {
      return <FreeDay {...props} />;
    },
}));

let arrives = true;
beforeEach(() => {
  arrives = true;
  saved.mockClear();
  window.localStorage.clear();
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  HTMLImageElement.prototype.decode = () => (arrives ? Promise.resolve() : Promise.reject());
});
afterEach(cleanup);

function Today({
  start,
  asked = false,
  busy = false,
}: {
  start?: () => void;
  asked?: boolean;
  busy?: boolean;
}) {
  const free = useFreeDay({ asked, busy, onStart: start });
  return (
    <div data-testid="today" data-away={free.away || undefined}>
      {free.layer}
    </div>
  );
}
const open = async (freeDay: string | null, props: Parameters<typeof Today>[0] = {}) => {
  render(
    <PortalDataProvider data={{ freeDay } as PortalData}>
      <Today {...props} />
    </PortalDataProvider>
  );
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
};
const away = () => screen.getByTestId("today").dataset.away === "true";

describe("the free day's moment", () => {
  it("names the missed day, says the streak is safe, and is remembered at once", async () => {
    await open("2026-12-22", { start: vi.fn() });
    expect(screen.getByText("You missed Tuesday")).toBeTruthy();
    expect(screen.getByText("Your streak is safe")).toBeTruthy();
    // "okay", never "free" (founder, 2026-12-23)
    expect(screen.getByText("One missed day a week is okay.")).toBeTruthy();
    expect(saved).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("kp-free-day")).toBe("2026-12-22");
  });

  it("empties the circle while it is up, and fills it again after", async () => {
    await open("2026-12-22", { start: vi.fn() });
    expect(away()).toBe(true);
    fireEvent.click(screen.getByText("Later"));
    expect(away()).toBe(false);
    expect(screen.queryByText("Your streak is safe")).toBeNull();
  });

  it("starts the Daily 10, or only closes when that is done", async () => {
    const start = vi.fn();
    await open("2026-12-22", { start });
    fireEvent.click(screen.getByText("Start the Daily 10"));
    expect(start).toHaveBeenCalledTimes(1);
    cleanup();
    window.localStorage.clear();
    await open("2026-12-22");
    expect(screen.queryByText("Later")).toBeNull();
    fireEvent.click(screen.getByText("Got it"));
    expect(away()).toBe(false);
  });

  it("is not shown twice, on a day with nothing missed, or over something else", async () => {
    for (const [day, props] of [
      [null, {}],
      ["2026-12-22", { asked: true }],
      ["2026-12-22", { busy: true }],
    ] as const) {
      await open(day, props);
      expect(screen.queryByText("Your streak is safe")).toBeNull();
      cleanup();
    }
    expect(saved).not.toHaveBeenCalled();
    window.localStorage.setItem("kp-free-day", "2026-12-15");
    await open("2026-12-22");
    expect(screen.queryByText("Your streak is safe")).toBeNull();
  });

  it("waits for another visit when its pictures do not come", async () => {
    arrives = false;
    await open("2026-12-22");
    expect(away()).toBe(false);
    expect(saved).not.toHaveBeenCalled();
  });
});

describe("a quiz that has the screen", () => {
  function Page() {
    const clear = useScreenClear(false);
    const free = useFreeDay({ ready: clear, asked: false, busy: !clear });
    return <>{free.layer}</>;
  }
  const settle = (run?: () => void) =>
    act(async () => {
      run?.();
      await new Promise((done) => setTimeout(done, 20));
    });
  const visit = () =>
    settle(
      () =>
        void render(
          <PortalDataProvider data={{ freeDay: "2026-12-22", viewer: "user_a" } as PortalData}>
            <Page />
          </PortalDataProvider>
        )
    );
  const news = () => screen.queryByText("Your streak is safe");
  const quiz = {};
  beforeEach(() => {
    window.sessionStorage.clear();
    resetFirstLook();
  });
  afterEach(() => leaveScreen(quiz));

  it("is never covered after a reload brings it back; the moment comes once it closes, and only once", async () => {
    window.sessionStorage.setItem(KEPT_KEY, "{}");
    await visit();
    // the quiz is still on its way back
    expect(news()).toBeNull();
    await settle(() => {
      firstLook();
      takeScreen(quiz);
      sayLooked("reopening");
    });
    expect(news()).toBeNull();
    expect(saved).not.toHaveBeenCalled();
    await settle(() => leaveScreen(quiz));
    expect(news()).toBeTruthy();
    expect(saved).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Got it"));
    await settle(() => void takeScreen(quiz));
    await settle(() => leaveScreen(quiz));
    expect(news()).toBeNull();
  });

  it("is not covered when Today opens under it (the browser's Back)", async () => {
    takeScreen(quiz);
    await visit();
    expect(news()).toBeNull();
    await settle(() => leaveScreen(quiz));
    expect(news()).toBeTruthy();
  });

  it("nothing to bring back after all: the moment does not wait for it", async () => {
    window.sessionStorage.setItem(KEPT_KEY, "{}");
    await visit();
    expect(news()).toBeNull();
    await settle(() => {
      firstLook();
      sayLooked("none");
    });
    expect(news()).toBeTruthy();
  });
});

describe("its fire", () => {
  it("has every picture it plays", () => {
    for (let n = 1; n <= film.sheets; n++)
      expect(existsSync(`public/images/streak/relight-${n}.webp`)).toBe(true);
    const cells = film.heats.length + film.pictures;
    expect(cells).toBeLessThanOrEqual(film.sheets * film.columns * film.rows);
    expect(film.rise).toBeLessThan(film.pictures);
  });

  it("is an ember till it catches, and a full flame when the words turn", () => {
    expect(fuelAt(CATCHES)).toBe(0);
    expect(fuelAt(SAFE)).toBe(1);
    // the coal's heat stays between the ones that were drawn
    for (let t = 0; t < CATCHES; t += 0.05) {
      expect(glowAt(t)).toBeGreaterThanOrEqual(film.heats[0] - 0.001);
      expect(glowAt(t)).toBeLessThanOrEqual(film.heats[film.heats.length - 1] + 0.001);
    }
    expect(sparksOf().length).toBeGreaterThan(20);
  });

  it("keeps the whole face on every screen, and the words under it", () => {
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [820, 1100],
      [1280, 720],
      [1440, 900],
    ]) {
      const s = stageOf(w, h);
      expect(poseAt(6, s).top).toBeGreaterThan(0);
      // from the coal to the foot of Later, as measured in the browser
      expect(h - s.y).toBeGreaterThan(h <= 620 ? 176 : 249);
    }
  });
});

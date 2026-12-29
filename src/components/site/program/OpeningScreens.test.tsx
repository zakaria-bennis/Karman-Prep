// @vitest-environment jsdom
// The three titles and their screens: a press puts that screen up and nothing else does, the other two are fetched
// only after the page has loaded or at a press, and the last screen stays until the pressed one is here.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import { MODES } from "@/components/site/ByMode";
import OpeningScreens, { SCREENS } from "./OpeningScreens";

const titles = pairs(section(22).pieces);
const alts = list(section(22).screens);
const draw = () =>
  render(
    <OpeningScreens titles={titles} alts={alts} label="Pieces">
      <h1>Nine weeks</h1>
    </OpeningScreens>
  ).container;
const press = (i: number) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp(titles[i][0]) }));
const up = (c: HTMLElement) => c.querySelector("img[data-on]")?.getAttribute("data-screen");
const files = (c: HTMLElement) => c.querySelectorAll("img[data-screen]").length;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("OpeningScreens", () => {
  it("has a title, its words and all four pictures for each screen", () => {
    expect(titles).toHaveLength(SCREENS.length);
    expect(alts).toHaveLength(SCREENS.length);
    for (const shot of SCREENS)
      for (const size of ["desk", "phone"])
        for (const mode of MODES)
          expect(
            existsSync(join(process.cwd(), `public/site/program/${shot}-${size}-${mode}.webp`))
          ).toBe(true);
  });

  it("arrives with the first screen only, and adds the rest once the page has loaded", () => {
    const c = draw();
    expect(files(c)).toBe(4);
    act(() => void vi.advanceTimersByTime(700));
    expect(files(c)).toBe(12);
    // it never turns by itself
    act(() => void vi.advanceTimersByTime(60_000));
    expect(up(c)).toBe("0");
  });

  it("puts a pressed screen up and describes only that one", () => {
    const c = draw();
    press(2);
    expect(up(c)).toBe("2");
    expect(screen.getAllByRole("button").map((b) => b.getAttribute("aria-pressed"))).toEqual([
      "false",
      "false",
      "true",
    ]);
    const said = [...c.querySelectorAll("img[data-screen]")].map((i) => i.getAttribute("alt"));
    expect([...new Set(said)].filter(Boolean)).toEqual([alts[2]]);
  });

  it("keeps the last screen up until the pressed one has arrived", async () => {
    const arrive: (() => void)[] = [];
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      value: () => new Promise<void>((done) => void arrive.push(done)),
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    const c = draw();
    press(1);
    expect(up(c)).toBe("0");
    await act(async () => arrive.forEach((done) => done()));
    expect(up(c)).toBe("1");
  });
});

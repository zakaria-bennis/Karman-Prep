// @vitest-environment jsdom
// The five points and their screens: each point has its own real screen, the next comes when the clock
// ends, and a press or an arrow key shows a point and stops the turning.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import PortalTour, { POINTS } from "./PortalTour";

beforeAll(() => {
  window.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

const rows = pairs(section(113).rows);
const alts = list(section(142).screens);
const draw = () => render(<PortalTour rows={rows} alts={alts} label="Points" />).container;
const chosen = () => screen.getByRole("tab", { selected: true }).querySelector("b")?.textContent;
const clock = (c: HTMLElement) => c.querySelector(".pt-clock");
/** The clock ends: the event under both of its names, since jsdom has React listen for the old one. */
const end = (c: HTMLElement) => {
  const on = clock(c)!;
  for (const name of ["animationend", "webkitAnimationEnd"])
    if (clock(c) === on) fireEvent(on, new Event(name, { bubbles: true }));
};

describe("PortalTour", () => {
  it("has a point, its words and its pictures by day and by night for each of the five", () => {
    expect(rows).toHaveLength(POINTS.length);
    expect(alts).toHaveLength(POINTS.length);
    const files = [...draw().querySelectorAll(".pt-shot :is(img, source)")].map(
      (el) => el.getAttribute("src") ?? el.getAttribute("srcset")
    );
    // four panels for a laptop and a phone, and one phone screen, each in both looks
    expect(new Set(files).size).toBe(18);
    for (const file of files) expect(existsSync(join(process.cwd(), "public", file!))).toBe(true);
  });

  it("has no laptop, one phone and no words laid on a picture", () => {
    const c = draw();
    expect(c.querySelectorAll(".mac")).toHaveLength(0);
    expect(c.querySelectorAll(".iphone")).toHaveLength(1);
    expect(c.querySelectorAll(".au-note")).toHaveLength(0);
  });

  it("turns to the next when the clock ends, and round to the first", () => {
    const c = draw();
    for (const [name] of [...rows.slice(1), rows[0]]) {
      end(c);
      expect(chosen()).toBe(name);
    }
  });

  it("shows a pressed point, describes only its screen, and stops turning", () => {
    const c = draw();
    fireEvent.click(screen.getByRole("tab", { name: new RegExp(rows[2][0]) }));
    expect(chosen()).toBe(rows[2][0]);
    expect(clock(c)).toBeNull();
    const shown = [...c.querySelectorAll(".pt-shot:not([aria-hidden])")];
    expect(shown).toHaveLength(1);
    expect(shown[0].querySelector("img")?.getAttribute("alt")).toBe(alts[2]);
  });

  it("moves with the arrow keys, round the ends", () => {
    draw();
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowUp" });
    expect(chosen()).toBe(rows[4][0]);
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowDown" });
    expect(chosen()).toBe(rows[0][0]);
  });
});

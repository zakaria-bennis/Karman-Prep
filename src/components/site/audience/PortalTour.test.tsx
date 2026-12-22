// @vitest-environment jsdom
// The five points and their screens: each point has its own real screen, the next comes when the ring
// closes, and a press or an arrow key shows a point and stops the turning.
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
const ring = (c: HTMLElement) => c.querySelector(".pt-ring");
/** The ring closes: the event under both of its names, since jsdom has React listen for the old one. */
const close = (c: HTMLElement) => {
  const on = ring(c)!;
  for (const name of ["animationend", "webkitAnimationEnd"])
    if (ring(c) === on) fireEvent(on, new Event(name, { bubbles: true }));
};

describe("PortalTour", () => {
  it("has a point, its words and both of its screens for each of the five", () => {
    expect(rows).toHaveLength(POINTS.length);
    expect(alts).toHaveLength(POINTS.length);
    for (const { shot } of POINTS)
      for (const size of ["desk", "phone"])
        expect(existsSync(join(process.cwd(), `public/site/tutors/${shot}-${size}.webp`))).toBe(
          true
        );
  });

  it("turns to the next when the ring closes, and round to the first", () => {
    const c = draw();
    for (const [name] of [...rows.slice(1), rows[0]]) {
      close(c);
      expect(chosen()).toBe(name);
    }
  });

  it("shows a pressed point, describes only its screen, and stops turning", () => {
    const c = draw();
    fireEvent.click(screen.getByRole("tab", { name: new RegExp(rows[2][0]) }));
    expect(chosen()).toBe(rows[2][0]);
    expect(ring(c)).toBeNull();
    expect(
      [...c.querySelectorAll(".pt-desk .mac-screen img")].map((i) => i.getAttribute("alt"))
    ).toEqual(alts.map((a, i) => (i === 2 ? a : "")));
  });

  it("moves with the arrow keys, round the ends", () => {
    draw();
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowUp" });
    expect(chosen()).toBe(rows[4][0]);
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowDown" });
    expect(chosen()).toBe(rows[0][0]);
  });
});

// @vitest-environment jsdom
// The portal on the phone at the opening of For tutors: both films and their first pictures are there, a tap holds the
// film and a second lets it go on, it rests off screen, and with less motion there is only the picture.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MODES } from "@/components/site/ByMode";

let still = false;
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => still }));
import PhoneFilm from "./PhoneFilm";

const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();
let see: (on: boolean) => void = () => {};
const show = () => render(<PhoneFilm alt="The portal" hold="Pause" letGo="Play" />);

beforeEach(() => {
  still = false;
  play.mockClear();
  pause.mockClear();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(told: (e: { isIntersecting: boolean }[]) => void) {
        see = (isIntersecting) => told([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    }
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("has the film and its first picture, by day and by night", () => {
  for (const mode of MODES)
    for (const kind of ["mp4", "webp"])
      expect(existsSync(join(process.cwd(), `public/site/tutors/film-phone-${mode}.${kind}`))).toBe(
        true
      );
});

it("plays on screen, is held by a tap, let go by a second, and rests off screen", () => {
  show();
  expect(play).not.toHaveBeenCalled();
  act(() => see(true));
  expect(play).toHaveBeenCalledTimes(1);
  pause.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(pause).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(play).toHaveBeenCalledTimes(2);
  pause.mockClear();
  act(() => see(false));
  expect(pause).toHaveBeenCalled();
});

it("stands still with less motion", () => {
  still = true;
  const { container } = show();
  expect(container.querySelector("video")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getAllByAltText("The portal").length).toBeGreaterThan(0);
});

// @vitest-environment jsdom
// The flying Karman wears the site's own face, untouched (founder, 2026-12-23: "Don't deviate at all from
// it"), is never a head with no body, and holds still for those who ask for less motion or have pinched in.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({ pinched: false, calm: false }));
vi.mock("@/components/learn/quiz-shell/use-pinched", () => ({ usePinched: () => now.pinched }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => now.calm }));
const { Fox } = await import("@/components/portal/Fox");
const { HeroKarman, HERO_FLIGHT, HERO_STILL, FILM_AFTER_MS } = await import("./HeroKarman");

const asked: string[] = [];
let arrives = true;
beforeEach(() => {
  vi.useFakeTimers();
  asked.length = 0;
  arrives = true;
  vi.stubGlobal(
    "Image",
    class {
      set src(url: string) {
        asked.push(url);
      }
      decode = () => (arrives ? Promise.resolve() : Promise.reject(new Error("offline")));
    }
  );
});
afterEach(() => {
  now.pinched = now.calm = false;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const show = async (wait = true) => {
  const { container } = render(<HeroKarman />);
  const body = container.querySelector("img")!;
  await act(async () => void fireEvent.load(body));
  if (wait) await act(async () => void vi.advanceTimersByTime(FILM_AFTER_MS));
  return { karman: container.firstElementChild!, body };
};

it("his face is the site's own drawing, to the letter", () => {
  const face = render(<Fox size={260} />).container.innerHTML;
  expect(render(<HeroKarman />).container.innerHTML).toContain(face);
});

it("he is not shown until his body is there", async () => {
  const { container } = render(<HeroKarman />);
  expect(container.firstElementChild!.hasAttribute("data-here")).toBe(false);
  await act(async () => void fireEvent.load(container.querySelector("img")!));
  expect(container.firstElementChild!.hasAttribute("data-here")).toBe(true);
});

it("the still gives way to the moving picture once that has arrived", async () => {
  const { body } = await show();
  expect(body.getAttribute("src")).toBe(HERO_FLIGHT);
});

it("if the moving picture cannot be had, he flies on as the still", async () => {
  arrives = false;
  const { karman, body } = await show();
  expect(body.getAttribute("src")).toBe(HERO_STILL);
  expect(karman.hasAttribute("data-here")).toBe(true);
});

it("asked for less motion, the moving picture is never even fetched", async () => {
  now.calm = true;
  const { body } = await show();
  expect(asked).toEqual([]);
  expect(body.getAttribute("src")).toBe(HERO_STILL);
});

it("his film waits for the page's first seconds, and never comes on a slow line or a data saver", async () => {
  await show(false);
  expect(asked).toEqual([]);
  await act(async () => void vi.advanceTimersByTime(FILM_AFTER_MS));
  expect(asked).toEqual([HERO_FLIGHT]);
  for (const connection of [{ effectiveType: "3g" }, { saveData: true }]) {
    asked.length = 0;
    vi.stubGlobal("navigator", { connection });
    const { body } = await show();
    expect(asked).toEqual([]);
    expect(body.getAttribute("src")).toBe(HERO_STILL);
  }
});

it("pinched bigger, he holds still", async () => {
  now.pinched = true;
  const { body } = await show();
  expect(body.getAttribute("src")).toBe(HERO_STILL);
});

it("both pictures are in the project", () => {
  for (const file of [HERO_STILL, HERO_FLIGHT])
    expect(existsSync(join(process.cwd(), "public", file))).toBe(true);
});

// @vitest-environment jsdom
// Pinched bigger, the challenge's city stops moving, and under the challenge's quiz it is not drawn at
// all: with the city sliding behind a pinched challenge, Safari reloaded the founder's iPhone tab
// (2026-12-10). The quiz's own pinch handling (quiz-shell/pinched.css) never reached it, because the
// challenge's quiz shows the banner's city instead of a landscape of its own (noWorld).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const zoom = vi.hoisted(() => ({ pinched: false }));
vi.mock("@/components/learn/quiz-shell/use-pinched", () => ({ usePinched: () => zoom.pinched }));
vi.mock("./play/usePlay", () => ({
  usePlay: () => ({ layer: null, play: vi.fn(), playing: null }),
}));
vi.mock("./homeworkMotion", () => ({ calm: () => true, finish: vi.fn() }));
vi.mock("./heroCity", () => ({
  TILE: { h: 560, scale: 1.5 },
  WIDE: { far: 1500, mid: 1700, near: 2000, front: 2400 },
  paintCity: () => "data:image/png;base64,",
  paintStars: () => "data:image/png;base64,",
}));
const { HeroFlight } = await import("./HomeworkHero");
const { ChallengeBanner } = await import("./HomeworkChallenge");

afterEach(() => {
  zoom.pinched = false;
});

const css = (file: string) => readFileSync(join(__dirname, file), "utf8");
/** The declarations of the rule whose selector is exactly `selector`. */
const rule = (file: string, selector: string) =>
  css(file).match(new RegExp(`(?:^|\\n)${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

it("the city says it is pinched only while it is", () => {
  for (const pinched of [false, true, false]) {
    zoom.pinched = pinched;
    const { container, unmount } = render(<HeroFlight />);
    expect(container.firstElementChild?.hasAttribute("data-zoomed")).toBe(pinched);
    unmount();
  }
});

it("pinched, nothing in the city moves or keeps a layer of its own", () => {
  const held = rule("homeworkHero.module.css", "\\.flight\\[data-zoomed\\] \\*");
  expect(held).toMatch(/animation: none !important/);
  expect(held).toMatch(/will-change: auto/);
});

it("the banner says it is pinched, and pinched under its quiz the city is gone and nothing blurs", () => {
  zoom.pinched = true;
  const { getByRole, getByText } = render(<ChallengeBanner onStart={vi.fn()} onLater={vi.fn()} />);
  const screen = getByRole("dialog");
  expect(screen.hasAttribute("data-pinched")).toBe(true);
  fireEvent.click(getByText("Take it on"));
  expect(screen.hasAttribute("data-going")).toBe(true);

  expect(rule("homeworkChallenge.module.css", "\\.screen\\[data-pinched\\]")).toMatch(
    /(?:^|\n)\s*backdrop-filter: none/
  );
  expect(
    rule("homeworkChallenge.module.css", "\\.screen\\[data-going\\]\\[data-pinched\\] \\.card")
  ).toMatch(/display: none/);
});

it("not pinched, the banner keeps its blur and its city", () => {
  const { getByRole } = render(<ChallengeBanner onStart={vi.fn()} onLater={vi.fn()} />);
  expect(getByRole("dialog").hasAttribute("data-pinched")).toBe(false);
});

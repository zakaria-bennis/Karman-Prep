// @vitest-environment jsdom
// The order of an ending whose cards changed metal (founder, 2026-12-25): the score, the cards' own scene, and only
// then the questions, so nothing plays out of sight behind the scene.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ActivityEnd } from "./ActivityEnd";
import type { EndView } from "./end-view";

const scene = vi.hoisted(() => ({ done: null as null | (() => void) }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("../HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("@/lib/painting/motion", async (real) => ({
  ...(await real<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => true,
}));
vi.mock("./CardChange", () => ({
  CardChange: ({ onDone }: { onDone: () => void }) => ((scene.done = onDone), null),
}));

afterEach(cleanup);

const view = (to: 1 | 2): EndView => ({
  activity: "set",
  title: "Similar and congruent triangles",
  right: 1,
  total: 1,
  answers: [{ ok: true }],
  coins: 0,
  coinLines: [],
  wallet: 0,
  multiplier: 1,
  level: { skill: "Similar and congruent triangles", from: 1, to },
});
const lit = (el: HTMLElement) => el.querySelector("[data-activity]")!.hasAttribute("data-light");
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 60)));

it("lights the questions only once the cards' scene is over", async () => {
  const { container } = render(<ActivityEnd view={view(2)} actions={{ done: vi.fn() }} />);
  await settle();
  expect(lit(container)).toBe(false);
  act(() => scene.done!());
  expect(lit(container)).toBe(true);
});

it("lights them by themselves when no card changed", async () => {
  const { container } = render(<ActivityEnd view={view(1)} actions={{ done: vi.fn() }} />);
  await settle();
  expect(lit(container)).toBe(true);
});

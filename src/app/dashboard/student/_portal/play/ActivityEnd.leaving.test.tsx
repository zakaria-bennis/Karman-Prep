// @vitest-environment jsdom
// After Finish the quiz stays in sight until the transition has its picture: no empty moment in between.
import { act, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ActivityEnd } from "./ActivityEnd";
import type { EndView } from "./end-view";

const intro = vi.hoisted(() => ({ taken: () => {}, landed: () => {} }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({
  QuizWorld: () => <i data-testid="world" />,
}));
vi.mock("../HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("@/lib/painting/motion", async (real) => ({
  ...(await real<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => false,
}));
vi.mock("./intro/Intro", () => ({
  Intro: (o: { onTaken(): void; onLanded(): void }) => {
    intro.taken = o.onTaken;
    intro.landed = o.onLanded;
    return null;
  },
}));

window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia;

const view: EndView = {
  activity: "set",
  title: "Invented skill",
  right: 1,
  total: 1,
  answers: [{ ok: true }],
  coins: 0,
  coinLines: [],
  wallet: 0,
  multiplier: 1,
};

it("keeps itself out of sight until the quiz is on the canvas, then takes its place in one go", () => {
  const card = document.createElement("div");
  card.innerHTML = '<div id="glass"></div><div id="sky"><i class="kp-backdrop"></i></div>';
  const { container, queryByTestId } = render(
    <ActivityEnd view={view} actions={{ done: vi.fn() }} intro={{ kind: "singularity", card }} />
  );
  const frame = container.querySelector(".kp-shell")!;
  expect(frame.hasAttribute("data-waiting")).toBe(true);
  // the live place stays with the quiz until then
  expect(queryByTestId("world")).toBeNull();
  // not inside act: React has to be done by the time the call returns, not a moment later
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
  intro.taken();
  expect(frame.hasAttribute("data-waiting")).toBe(false);
  expect(queryByTestId("world")).not.toBeNull();
  expect(card.querySelector<HTMLElement>("#glass")!.style.visibility).toBe("hidden");
  expect(card.querySelector<HTMLElement>("#sky")!.style.visibility).toBe("");
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  act(() => intro.landed());
  expect(container.querySelector("[data-held]")).toBeNull();
});

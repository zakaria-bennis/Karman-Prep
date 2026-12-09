// @vitest-environment jsdom
// While pinched, the quiz screen says so (data-pinched), and its stylesheet takes the blur away.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { modeFor } from "@/lib/quiz/mode";
import { longSet } from "../../../../tests/quiz-shell/fixture/questions";

const zoom = vi.hoisted(() => ({ pinched: false }));
vi.mock("./use-pinched", () => ({ usePinched: () => zoom.pinched }));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
const { QuizShell } = await import("./QuizShell");
const { FlowStage } = await import("@/components/quiz-flows/FlowStage");
const { StageFrame } = await import("@/components/quiz-flows/StageFrame");

const questions = longSet(2).map((i) => i.q);
const shell = () =>
  render(
    <QuizShell
      mode={modeFor("skill", { hasTutor: false })}
      questions={questions}
      attemptKey="pinched"
      index={0}
      section="Math"
      onNavigate={vi.fn()}
      reviews={{}}
    />
  ).container.querySelector("[data-quiz-shell]");

it("carries data-pinched only while pinched", () => {
  zoom.pinched = false;
  expect(shell()?.hasAttribute("data-pinched")).toBe(false);
  zoom.pinched = true;
  expect(shell()?.hasAttribute("data-pinched")).toBe(true);
});

it("takes the frost away and hides the landscape while pinched", () => {
  const css = readFileSync(join(__dirname, "pinched.css"), "utf8");
  expect(css).toMatch(/\[data-pinched\][^{]*\{[^}]*--quiz-frost:\s*none/);
  // a table's pinned cells go solid; its fade edges lose only the blur, never turning into a solid strip
  const rule = (selector: string) =>
    css.match(new RegExp(`${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  expect(rule(":is\\(td\\.sticky, th\\.sticky\\)")).toMatch(/background: var\(--quiz-solid\)/);
  expect(rule("\\[data-fade\\]")).toMatch(/backdrop-filter: none/);
  expect(rule("\\[data-fade\\]")).not.toMatch(/background:/);
  const shellCss = readFileSync(join(__dirname, "quiz-shell.module.css"), "utf8");
  expect(shellCss).toMatch(/\.shell\[data-pinched\] > \.world,/);
  // the start, break and end screens: no landscape and no blur at all
  expect(shellCss).toMatch(
    /:global\(\[data-flow-stage\]\[data-pinched\]\) > \.world \{\s*display: none;/
  );
  expect(rule("\\[data-flow-stage\\]\\[data-pinched\\] \\*")).toMatch(/backdrop-filter: none/);
});

it("the start, break and end screens carry data-pinched only while pinched", () => {
  const back = { href: "/dashboard/student?page=library", label: "Library" };
  for (const pinched of [false, true]) {
    zoom.pinched = pinched;
    for (const screen of [
      render(<FlowStage back={back}>Start</FlowStage>),
      render(<StageFrame back={back}>Break</StageFrame>),
    ]) {
      const stage = screen.container.querySelector("[data-flow-stage]");
      expect(stage?.hasAttribute("data-pinched")).toBe(pinched);
      screen.unmount();
    }
  }
});

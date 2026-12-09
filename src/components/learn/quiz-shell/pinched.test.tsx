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
const { QuizShell } = await import("./QuizShell");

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
  const shellCss = readFileSync(join(__dirname, "quiz-shell.module.css"), "utf8");
  expect(shellCss).toMatch(/\.shell\[data-pinched\] > \.world \{\s*display: none;/);
});

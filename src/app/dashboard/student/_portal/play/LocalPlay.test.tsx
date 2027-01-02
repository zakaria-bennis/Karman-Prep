// @vitest-environment jsdom
// On a shared computer a strategy quiz's clock, pen and crossed-out choices are each student's own. What is
// kept of its answers: strategyLeft.test.tsx.
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const shell = vi.hoisted(() => ({ key: "" }));
vi.mock("@/components/learn/quiz-shell/QuizShell", () => ({
  QuizShell: (p: { attemptKey: string }) => ((shell.key = p.attemptKey), null),
}));
vi.mock("@/lib/student/strategy-left-actions", () => ({
  actionStrategyLeft: async () => ({ ok: true, left: null }),
  actionKeepStrategy: async () => ({ ok: true }),
}));
import { LocalPlay } from "./LocalPlay";
import { PlayViewer } from "./playViewer";

const questions = [{ text: "t", choices: ["a", "b", "c", "d"], right: 0, why: "w" }];
const keyFor = (who: string) => {
  cleanup();
  render(
    <PlayViewer who={who}>
      <LocalPlay
        questions={questions}
        section="Strategy"
        topic="T"
        playKey="abcd1234"
        leftAs="m-circles"
        onFinished={vi.fn()}
        onExit={vi.fn()}
      />
    </PlayViewer>
  );
  return shell.key;
};
afterEach(cleanup);

it("keeps two students apart", () => {
  const first = keyFor("a");
  expect(keyFor("b")).not.toBe(first);
  expect(keyFor("a")).toBe(first);
});

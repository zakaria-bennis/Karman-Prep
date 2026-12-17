// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QuizShell, type QuizShellProps } from "./QuizShell";
import { LevelUpCard, bandRank, bandRose } from "./LevelUpCard";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizReview } from "@/types/quiz";
import { longSet } from "../../../../tests/quiz-shell/fixture/questions";

const items = longSet(6);
const questions = items.map((i) => i.q);
const graded = (
  i: number,
  correct: boolean,
  points: 0 | 10 | 15 = correct ? 10 : 0
): StudentQuizReview => ({
  ...items[i].key,
  isCorrect: correct,
  studentAnswer: correct ? "A" : "B",
  points,
});

function shell(over: Partial<QuizShellProps>) {
  const props: QuizShellProps = {
    mode: modeFor("skill", { hasTutor: false }),
    questions,
    attemptKey: "rewards",
    index: 0,
    section: "Math",
    onNavigate: vi.fn(),
    reviews: {},
    ...over,
  };
  return { props, ...render(<QuizShell {...props} />) };
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe("bottom-bar reward", () => {
  it("says exactly Correct, with no token chip", () => {
    shell({ reviews: { n1: graded(0, true) } });
    const bar = screen.getByRole("status", { name: "Answer result" });
    expect(bar.textContent).toContain("Correct");
    expect(bar.textContent).not.toContain("+10");
  });
  it("a hard question shows no +15 either (tokens only on the result screen)", () => {
    shell({ reviews: { n1: graded(0, true, 15) } });
    const text = screen.getByRole("status", { name: "Answer result" }).textContent ?? "";
    expect(text).not.toContain("+15");
    expect(text).not.toContain("points");
  });
  it("says exactly Not quite for a wrong answer", () => {
    shell({ reviews: { n1: graded(0, false) } });
    expect(screen.getByRole("status", { name: "Answer result" }).textContent).toContain(
      "Not quite"
    );
  });
  it("never appears when grading waits until the end or in review", () => {
    shell({
      mode: modeFor("timed", { baseSeconds: 600, hasTutor: false }),
      reviews: { n1: graded(0, true) },
    });
    expect(screen.queryByRole("status", { name: "Answer result" })).toBeNull();
    shell({ mode: modeFor("review", { hasTutor: false }), reviews: { n1: graded(0, true) } });
    expect(screen.queryByRole("status", { name: "Answer result" })).toBeNull();
  });
  it("says nothing on screen about an answer, right or wrong (a screen reader is still told)", () => {
    const { rerender, props } = shell({ reviews: { n1: graded(0, true) } });
    const told = screen.getByRole("status", { name: "Answer result" });
    expect(told.textContent).toBe("Correct.");
    expect(document.querySelector("[data-drawing]")).toBeNull();
    rerender(
      <QuizShell {...props} index={1} reviews={{ n1: graded(0, true), n2: graded(1, false) }} />
    );
    expect(screen.getByRole("status", { name: "Answer result" }).textContent).toBe("Not quite.");
  });
});

describe("progress dots", () => {
  it("fill by result for short sets", () => {
    shell({ index: 1, reviews: { n1: graded(0, true) } });
    const dots = screen.getAllByTestId("progress-dot");
    expect(dots).toHaveLength(6);
    expect(dots[0].getAttribute("data-state")).toBe("correct");
    expect(dots[1].getAttribute("data-state")).toBe("current");
  });
  it("long sets show the counter instead", () => {
    const many = longSet(27);
    shell({ questions: many.map((i) => i.q), index: 2 });
    expect(screen.queryAllByTestId("progress-dot")).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Question 3 of 27/ })).toBeTruthy();
  });
});

describe("level up", () => {
  it("ranks bands and shows only when the band rose", () => {
    expect(bandRank("proficient")).toBeGreaterThan(bandRank("developing"));
    const { container, rerender } = render(
      <LevelUpCard
        skill="Linear equations"
        before="developing"
        after="proficient"
        onDone={() => undefined}
      />
    );
    expect(container.textContent).toContain("Linear equations");
    expect(container.textContent).toContain("Proficient");
    rerender(
      <LevelUpCard
        skill="Linear equations"
        before="proficient"
        after="developing"
        onDone={() => undefined}
      />
    );
    expect(container.textContent).toBe("");
    // A first completed set has no band before it: no fanfare, least of all for "Struggling".
    rerender(
      <LevelUpCard
        skill="Linear equations"
        before={null}
        after="struggling"
        onDone={() => undefined}
      />
    );
    expect(container.textContent).toBe("");
    expect(bandRose(null, "mastered")).toBe(false);
    expect(bandRose("developing", "proficient")).toBe(true);
  });
});

// @vitest-environment jsdom
// What the quiz screen tells the page around it: an answer that is crossed out is gone there too, the
// keyboard waits as the button does, and a section that could not be sent says so where it was sent.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";
import { modeFor } from "@/lib/quiz/mode";
import { choiceOrder } from "@/lib/quiz/shuffle";
import { FIXTURE } from "../../../../tests/quiz-shell/fixture/questions";
import { QuizAlert } from "./QuizAlert";
import { QuizShell, type QuizShellProps } from "./QuizShell";
import { NEXT_HOLD_MS } from "./use-shell-effects";

await loadFigureEngine();

vi.mock("@/app/learn/saved-question-actions", () => ({
  actionSetBookmark: vi.fn(async () => ({ saved: true })),
  actionFlagForTutor: vi.fn(async () => undefined),
  actionReportProblem: vi.fn(async () => undefined),
}));

const math = FIXTURE[1];
const timed = modeFor("timed", { baseSeconds: 600, hasTutor: false });
const setup = (over: Partial<QuizShellProps> = {}) => {
  const props: QuizShellProps = {
    mode: timed,
    questions: [math.q],
    attemptKey: `t-${Math.random()}`,
    index: 0,
    section: "Math",
    onNavigate: vi.fn(),
    onSelectAnswer: vi.fn(),
    onFinish: vi.fn(),
    reviews: {},
    ...over,
  };
  const shown = render(<QuizShell {...props} />);
  return {
    props,
    again: (more: Partial<QuizShellProps>) => shown.rerender(<QuizShell {...props} {...more} />),
  };
};

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.useRealTimers());

it("says a calm word on a strip of its own, outside the question and its answers", () => {
  const { again } = setup({ notice: "Exam 2 is still running. You are back in it." });
  const said = screen.getByText(/still running/);
  expect(said.getAttribute("role")).toBe("status");
  expect(said.dataset.tone).toBe("hint");
  expect(said.parentElement!.contains(screen.getAllByRole("radio")[0])).toBe(false);
  again({ notice: null });
  expect(screen.queryByText(/still running/)).toBeNull();
});

describe("crossing out the answer that was picked", () => {
  const letters = math.q.answer_choices.map((c) => c.letter);
  // a seed that moves the choices, so the letter shown is not the question's own
  const seed = ["a", "b", "c", "d"].find((s) => choiceOrder(s, math.q.id, letters)[1] !== "B")!;
  const own = choiceOrder(seed, math.q.id, letters)[1];

  it("clears it for the page too, and bringing the choice back does not pick it again", () => {
    const { props } = setup({ shuffleSeed: seed });
    fireEvent.click(screen.getAllByRole("radio")[1]);
    expect(props.onSelectAnswer).toHaveBeenLastCalledWith(math.q.id, own);
    fireEvent.click(screen.getByRole("button", { name: "Cross out choice B" }));
    expect(props.onSelectAnswer).toHaveBeenLastCalledWith(math.q.id, null);
    fireEvent.click(screen.getByRole("button", { name: "Restore choice B" }));
    expect(props.onSelectAnswer).toHaveBeenCalledTimes(2);
  });

  it("with the X key as well", () => {
    const { props } = setup({ shuffleSeed: seed });
    fireEvent.click(screen.getAllByRole("radio")[1]);
    screen.getAllByRole("radio")[1].focus();
    fireEvent.keyDown(window, { key: "x" });
    expect(screen.getAllByRole("radio")[1]).toHaveAttribute("aria-checked", "false");
    expect(props.onSelectAnswer).toHaveBeenLastCalledWith(math.q.id, null);
  });

  it("another choice crossed out leaves the answer alone", () => {
    const { props } = setup({ shuffleSeed: seed });
    fireEvent.click(screen.getAllByRole("radio")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Cross out choice C" }));
    expect(props.onSelectAnswer).toHaveBeenCalledTimes(1);
  });
});

it("the arrow and Enter wait after a miss as the Next button does", () => {
  vi.useFakeTimers();
  const { props, again } = setup({
    mode: modeFor("skill", { hasTutor: false }),
    questions: [math.q, FIXTURE[0].q],
  });
  again({
    reviews: { [math.q.id]: { ...math.key, isCorrect: false, studentAnswer: "A" } },
  });
  const press = (key: string) => {
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(window, { key });
  };
  press("ArrowRight");
  press("Enter");
  expect(props.onNavigate).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(NEXT_HOLD_MS));
  press("ArrowRight");
  expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1);
});

it("a section that was not sent says so on Check your work, and Submit is busy while it goes", () => {
  vi.useFakeTimers();
  const { props, again } = setup();
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  again({ submitting: true });
  const submit = screen.getByRole("button", { name: "Submit section" });
  expect(submit).toHaveAttribute("aria-busy", "true");
  fireEvent.click(submit);
  expect(props.onFinish).not.toHaveBeenCalled();
  again({ feedback: <QuizAlert text="It was not sent." /> });
  expect(screen.getByRole("heading", { name: "Check your work" })).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("It was not sent.");
  act(() => void vi.advanceTimersByTime(1_000));
  fireEvent.click(submit);
  expect(props.onFinish).toHaveBeenCalledOnce();
});

it("Escape closes the More menu wherever the keyboard is, and leaves the highlighter on", () => {
  setup();
  const more = screen.getByRole("button", { name: "More" });
  fireEvent.click(more);
  // picked up by its key while the menu is open
  fireEvent.keyDown(document.body, { key: "h" });
  (document.activeElement as HTMLElement | null)?.blur();
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(more).toHaveAttribute("aria-expanded", "false");
  const on = () => document.querySelector("[data-quiz-shell]")!.hasAttribute("data-highlighter");
  expect(on()).toBe(true);
  // the next one puts the tool away, as before
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(on()).toBe(false);
});

describe("the keys behind an open window", () => {
  it("never pick an answer behind the question list or the question about leaving", () => {
    const { props, again } = setup({ onExit: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    fireEvent.keyDown(window, { key: "a" });
    expect(props.onSelectAnswer).not.toHaveBeenCalled();
    again({ asking: <p>Leave?</p> });
    fireEvent.keyDown(window, { key: "a" });
    expect(props.onSelectAnswer).not.toHaveBeenCalled();
  });

  it("nor while the section is being sent", () => {
    const { props } = setup({ submitting: true });
    fireEvent.keyDown(window, { key: "a" });
    expect(props.onSelectAnswer).not.toHaveBeenCalled();
  });
});

it("a section handed in carries the time of the question still open", () => {
  vi.useFakeTimers();
  const said: string[] = [];
  const times: number[] = [];
  const { props } = setup({
    attemptKey: "00000000-0000-4000-8000-0000000000aa:rw1",
    onSignals: (s) => {
      said.push("signals");
      times.push(s.items[0].activeMs);
    },
    onFinish: vi.fn(() => void said.push("finish")),
  });
  act(() => void vi.advanceTimersByTime(20_000));
  fireEvent.click(screen.getByRole("button", { name: /^Review/ }));
  // the check page is looked at: a press this moment was still meant for Review
  fireEvent.click(screen.getByRole("button", { name: /^Submit/ }));
  expect(props.onFinish).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(1_000));
  fireEvent.click(screen.getByRole("button", { name: /^Submit/ }));
  expect(props.onFinish).toHaveBeenCalledOnce();
  expect(said).toEqual(["signals", "finish"]);
  expect(times[0]).toBeGreaterThan(19_000);
});

// @vitest-environment jsdom
// One assignment's page, read without color or sight: what the numbers count, which choice is right, which
// squares were missed, and a question named with its math. And the row pressed keeps its place.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReviewQuestion } from "@/lib/school/review";
import { holdTop } from "./holdTop";
import { Review, type Doer } from "./Review";

afterEach(cleanup);
const question = (id: string, more: Partial<ReviewQuestion["sample"]> = {}): ReviewQuestion => ({
  id,
  math: true,
  skill: "Linear functions",
  sample: {
    prompt: "If $y = x^2$, what is $\\frac{y}{2}$?",
    choices: ["One", "Two", "Three", "Four"],
    answer: 1,
    why: "",
    ...more,
  },
  asked: 3,
  missed: [{ seatId: "a", picked: 2, given: "9" }],
});
const doer = (seatId: string, name: string): Doer => ({
  seatId,
  name,
  firstName: name.split(" ")[0],
  done: true,
  line: "Today",
  right: 1,
  marks: [{ question: "q1", right: seatId !== "a" }],
  score: null,
});
const show = (questions: ReviewQuestion[]) =>
  render(
    <Review
      doers={[doer("a", "Ana Park"), doer("b", "Ben Ode")]}
      questions={questions}
      domains={[]}
      test={false}
    />
  );

it("says what each number counts, in a name of its own", () => {
  show([question("q1")]);
  const names = screen.getAllByRole("button", { pressed: false }).map((b) => b.ariaLabel);
  expect(screen.getByRole("button", { name: "Missed questions, 1" })).toBeTruthy();
  expect(names).toEqual(["Done, 2", "Not yet, 0"]);
  expect(screen.getByRole("button", { name: /^1 of 3 missed this/ }).ariaLabel).toBe(
    "1 of 3 missed this. Linear functions. If y = x², what is y/2?"
  );
});

it("says which answer is right, chosen or typed", () => {
  show([question("q1")]);
  fireEvent.click(screen.getByRole("button", { name: /missed this/ }));
  const row = (words: string) => screen.getByText(words).closest("li")!;
  expect(within(row("Two")).getByText("Right answer")).toBeTruthy();
  expect(within(row("Three")).getByText(/^Ana \w+/)).toBeTruthy();
  expect(screen.getAllByText("Right answer")).toHaveLength(1);
  cleanup();
  show([question("q1", { choices: [], answer: -1, typed: { given: "", correct: "8" } })]);
  fireEvent.click(screen.getByRole("button", { name: /missed this/ }));
  expect(within(row("8")).getByText("Right answer")).toBeTruthy();
});

it("keeps the row pressed where it is while another shuts above it", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
  const page = document.documentElement;
  Object.defineProperty(document, "scrollingElement", { configurable: true, value: page });
  page.scrollTop = 900;
  const row = document.body.appendChild(document.createElement("button"));
  let above = 1448;
  row.getBoundingClientRect = () => ({ top: above - page.scrollTop }) as DOMRect;
  holdTop(row);
  above -= 700;
  frames.shift()!(0);
  expect(row.getBoundingClientRect().top).toBe(548);
  // the reader scrolls: it is theirs again
  window.dispatchEvent(new Event("wheel"));
  page.scrollTop = 0;
  frames.shift()!(0);
  expect([page.scrollTop, frames.length]).toEqual([0, 0]);
  vi.unstubAllGlobals();
});

it("a missed square leads the keyboard to the question it opens", () => {
  show([question("q1")]);
  fireEvent.click(screen.getByRole("button", { name: "Done, 2" }));
  const square = screen.getByRole("button", { name: /^Question 1, missed/ });
  square.focus();
  fireEvent.click(square);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: /missed this/ }));
});

it("the question opened is brought into view, and not after the page has gone", () => {
  vi.useFakeTimers();
  const view = vi.fn();
  Element.prototype.scrollIntoView = view;
  try {
    for (const [leaves, times] of [
      [false, 1],
      [true, 0],
    ] as const) {
      view.mockClear();
      show([question("q1")]);
      fireEvent.click(screen.getByRole("button", { name: "Done, 2" }));
      fireEvent.click(screen.getByRole("button", { name: /^Question 1, missed/ }));
      if (leaves) cleanup();
      vi.advanceTimersByTime(400);
      expect(view).toHaveBeenCalledTimes(times);
      cleanup();
    }
  } finally {
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    vi.useRealTimers();
  }
});

it("sets each step of the reason apart, and a worked line on its own", () => {
  show([question("q1", { why: "1. Double $x$.\n2. Halve it.\n\nThe answer is B." })]);
  fireEvent.click(screen.getByRole("button", { name: /missed this/ }));
  const step = screen.getByText(/Halve it/).closest("li")!;
  expect(step.parentElement!.tagName).toBe("OL");
  expect(step.textContent).not.toContain("Double");
});

it("keeps in a closed row the equation its sentence speaks of", () => {
  const prompt = "$$c(x) = 9x + 4$$\n\nThe function gives a cost. What is $c(2)$?";
  show([question("q1", { prompt })]);
  const row = screen.getByRole("button", { name: /missed this/ });
  expect(row.ariaLabel).toContain("c(x) = 9x + 4. The function gives a cost.");
  expect(row.querySelectorAll(".katex")).toHaveLength(2);
});

it("names each student whole: a classmate may share the first name", () => {
  const q = question("q1");
  q.missed = ["a", "b", "c"].map((seatId) => ({ seatId, picked: 2, given: "9" }));
  render(
    <Review
      doers={[doer("a", "Ana Park"), doer("b", "Ana Ode"), doer("c", "Ben Ray")]}
      questions={[q]}
      domains={[]}
      test={false}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: /missed this/ }));
  const row = screen.getByText("Three").closest("li")!;
  expect(row.textContent).toContain("Ana Park, Ana Ode, Ben Ray");
});

it("shows the text a question is about, also when it is kept apart from the question", () => {
  const above = { passage_a: "Ferns grow slowly.", passage_b: "Ferns grow fast." };
  show([question("q1", { prompt: "How would they disagree?", above })]);
  fireEvent.click(screen.getByRole("button", { name: /missed this/ }));
  for (const words of [/Text 1/, /Ferns grow fast/, /How would they disagree/])
    expect(screen.getAllByText(words).length).toBeGreaterThan(0);
});

// @vitest-environment jsdom
// The explanation as a student meets it, on the made-up questions of /dev/explanation-layouts: short
// first, a few words on each wrong choice, the full steps one press away, and the ask bar.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleQuestion, sampleReview } from "@/app/dev/explanation-layouts/sample";
import { LAYOUT_SAMPLES, SAMPLE_KEYS, type SampleKey } from "@/app/dev/explanation-layouts/samples";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";
import { modeFor } from "@/lib/quiz/mode";
import { QuizShell, type QuizShellProps } from "../QuizShell";
import { AskBarOn, type AskHost } from "./ask-state";

await loadFigureEngine();
// jsdom lays nothing out: words have no place on screen, so none are lit
Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;

// the calculator itself is tested in its own folder: here only what is typed on it
const typed = vi.hoisted(() => ({ calls: [] as string[] }));
vi.mock("@/components/calculator/CalculatorLoader", async (original) => {
  const { useEffect } = await import("react");
  return {
    ...(await original<object>()),
    CalculatorLoader: ({ onHandle }: { onHandle(h: unknown): void }) => {
      useEffect(() => {
        onHandle({
          calculator: {
            getExpressions: () => [{ id: "blank" }],
            setExpression: (e: { id: string; latex?: string }) =>
              typed.calls.push(`${e.id} ${e.latex}`),
            removeExpression: (e: { id: string }) => typed.calls.push(`${e.id} away`),
            setMathBounds: () => {},
          },
        });
      }, [onHandle]);
      return null;
    },
  };
});

function show(key: SampleKey, over: Partial<QuizShellProps> & { parts?: boolean } = {}, on = true) {
  const { parts = true, ...props } = over;
  const sample = LAYOUT_SAMPLES[key];
  const q = sampleQuestion(key, sample);
  render(
    <AskBarOn on={on}>
      <QuizShell
        mode={modeFor("skill", { hasTutor: false })}
        questions={[q]}
        attemptKey={`t-${Math.random()}`}
        index={0}
        section="Practice"
        onNavigate={vi.fn()}
        onSubmit={vi.fn()}
        reviews={{ [q.id]: sampleReview(sample, { parts, right: false }) }}
        {...props}
      />
    </AskBarOn>
  );
  return screen.getByRole("region", { name: "Explanation" });
}
const steps = (pane: HTMLElement) => within(pane).getByRole("button", { name: "Step by step" });
const others = (pane: HTMLElement) =>
  within(pane).getByRole("button", { name: "Why the others are wrong" });
const slipOn = (letter: string) =>
  document.querySelector(`[data-ink-choice="${letter}"] [data-slip]`)?.textContent ?? null;

beforeEach(() => {
  sessionStorage.clear();
  typed.calls = [];
});

describe("the short view", () => {
  it.each(SAMPLE_KEYS.filter((k) => k !== "loose"))("draws %s, with its steps closed", (key) => {
    const pane = show(key);
    expect(pane.querySelector("[data-explanation-short]")).not.toBeNull();
    expect(pane.querySelector("ol[class*='steps'], [class*='steps'] ol")).toBeNull();
  });

  it("says where the student's own choice goes wrong, and the others' when they ask", () => {
    const pane = show("word");
    const { correct, picked, parts } = LAYOUT_SAMPLES.word;
    for (const letter of ["A", "B", "C", "D"] as const)
      expect(slipOn(letter)).toBe(letter === picked ? parts!.wrong![letter] : null);
    fireEvent.click(others(pane));
    for (const letter of ["A", "B", "C", "D"] as const)
      expect(slipOn(letter)).toBe(letter === correct ? null : parts!.wrong![letter]);
  });

  it("says nothing of the wrong choices to a student who was right, until they ask", () => {
    const sample = LAYOUT_SAMPLES.word;
    const reviews = {
      [sampleQuestion("word", sample).id]: sampleReview(sample, { parts: true, right: true }),
    };
    const pane = show("word", { reviews });
    expect(document.querySelector("[data-slip]")).toBeNull();
    fireEvent.click(others(pane));
    expect(document.querySelectorAll("[data-slip]")).toHaveLength(3);
  });

  it("answers the student's own answer, wherever its choice is shown, and nobody else's", () => {
    const sample = LAYOUT_SAMPLES.word;
    const { id } = sampleQuestion("word", sample);
    const told = {
      ...sample.parts!,
      missed: [
        { answer: "A", text: "You read it as slow." },
        { answer: "C", text: "You read it as well known." },
      ],
    };
    const review = sampleReview({ ...sample, parts: told }, { parts: true, right: false });
    const pane = show("word", { reviews: { [id]: review }, shuffleSeed: "someone" });
    expect(pane).toHaveTextContent("Your answerYou read it as well known.");
    expect(pane).not.toHaveTextContent("You read it as slow.");
    // said in full there, so not a second time on the choice
    expect(document.querySelector("[data-slip]")).toBeNull();
  });

  it("follows the letters on screen when the choices are shuffled", () => {
    const { choices, correct, parts } = LAYOUT_SAMPLES.word;
    fireEvent.click(others(show("word", { shuffleSeed: "someone" })));
    const seen = ["A", "B", "C", "D"].map((letter) => {
      const words = document.querySelector(
        `[data-ink-choice="${letter}"] [data-choice-words]`
      )!.textContent!;
      const own = "ABCD"[choices.indexOf(words)] as "A";
      expect(slipOn(letter)).toBe(own === correct ? null : parts!.wrong![own]);
      return own;
    });
    expect(seen.join("")).not.toBe("ABCD");
  });

  it("shows a text it cannot read as it is written", () => {
    const pane = show("loose", { parts: false });
    expect(pane.querySelector("[data-explanation-short]")).toBeNull();
    expect(pane.textContent).toContain("Substituting 3 for x");
  });
});

describe("the full steps", () => {
  it("build the figure up to the step in hand, under the finished one", () => {
    const sample = LAYOUT_SAMPLES.triangle;
    const { id } = sampleQuestion("triangle", sample);
    const step = (title: string) => ({ title, text: "One thing is done here." });
    const parts = {
      v: 1 as const,
      short: "The ladder is the longest side.",
      steps: [step("Draw the wall"), step("Mark the corner"), step("Find the ladder")],
      stages: [1, 3].map((n) => ({ step: n, figure: sample.figure as Record<string, unknown> })),
    };
    const review = sampleReview({ ...sample, parts }, { parts: true, right: false });
    const pane = show("triangle", { reviews: { [id]: review } });
    const stage = () => pane.querySelector("[data-stage]")?.getAttribute("data-stage") ?? null;
    // closed: every stage lies there, and the finished one shows
    const shown = pane.querySelectorAll("[data-on]");
    expect(shown).toHaveLength(1);
    expect(shown[0].nextElementSibling).toBeNull();
    expect(stage()).toBeNull();
    fireEvent.click(steps(pane));
    expect(stage()).toBe("1");
    fireEvent.click(within(pane).getByRole("button", { name: "Next step" }));
    expect(stage()).toBe("1");
    fireEvent.click(within(pane).getByRole("button", { name: "Next step" }));
    expect(stage()).toBe("2");
  });

  it("open in place and are walked one at a time", () => {
    const pane = show("word");
    fireEvent.click(steps(pane));
    expect(steps(pane)).toHaveAttribute("aria-expanded", "true");
    const current = () => pane.querySelector('[aria-current="step"]')!.textContent;
    const back = within(pane).getByRole("button", { name: "Back" });
    const next = within(pane).getByRole("button", { name: "Next step" });
    expect(back).toBeDisabled();
    const first = current();
    fireEvent.click(next);
    expect(current()).not.toBe(first);
    expect(back).toBeEnabled();
    while (!(next as HTMLButtonElement).disabled) fireEvent.click(next);
    expect(current()).toContain(LAYOUT_SAMPLES.word.parts!.tip);
    fireEvent.click(back);
    expect(next).toBeEnabled();
  });

  it("hold every word of the bank's own text, on the steps or on the choice it is about", () => {
    const pane = show("boundaries", { parts: false });
    fireEvent.click(steps(pane));
    fireEvent.click(others(pane));
    const page = document.body.textContent!.toLowerCase();
    const words = LAYOUT_SAMPLES.boundaries.plain.toLowerCase().match(/[a-z]{4,}/g)!;
    for (const w of words.filter((x) => !["others", "wrong", "asks"].includes(x)))
      expect(page).toContain(w);
  });
});

describe("the calculator", () => {
  it("types a line for each press of Next, says why, and takes it away on Back", async () => {
    const pane = show("system", { hasCalculator: true });
    const [one, two] = LAYOUT_SAMPLES.system.parts!.calculator!;
    const press = (name: string) =>
      fireEvent.click(within(pane).getAllByRole("button", { name })[0]);
    // a slow machine types slowly
    const slow = { timeout: 20_000 };
    const last = (call: string) => waitFor(() => expect(typed.calls.at(-1)).toBe(call), slow);
    // closed, and nothing of it is loaded, until it is asked for
    expect(typed.calls).toEqual([]);
    press("On the calculator");
    // the line it opens with is cleared, and nothing is typed until Next
    expect(typed.calls).toEqual(["blank away"]);
    press("Next line");
    await last(`walk-0 ${one.line}`);
    await waitFor(() => expect(pane.textContent).toContain(one.why), slow);
    press("Next line");
    await last(`walk-1 ${two.line}`);
    press("Back");
    await last("walk-1 away");
  }, 60_000);
});

describe("the ask bar", () => {
  const bar = () => screen.queryByRole("textbox", { name: "Ask about this question" });
  const ask = async (words: string) => {
    fireEvent.change(bar()!, { target: { value: words } });
    await act(async () => void fireEvent.submit(bar()!.closest("form")!));
  };

  it("is not there while the server has it off, or with nowhere to send a question", () => {
    show("word", { onAsk: vi.fn() }, false);
    expect(bar()).toBeNull();
  });
  it("is not there without a host", () => {
    show("word");
    expect(bar()).toBeNull();
  });

  it("sends the question with what was said before, and puts the answer above the bar", async () => {
    const onAsk = vi.fn<AskHost>(async () => ({ ok: true, reply: "Read it again.", left: 2 }));
    show("word", { onAsk });
    await ask("Why not C?");
    expect(screen.getByRole("log").textContent).toMatch(/Why not C\?.*Read it again\./);
    expect(screen.getByText("2 left today")).toBeInTheDocument();
    await ask("And A?");
    expect(onAsk).toHaveBeenLastCalledWith("explained-word", { how: "ask", text: "And A?" }, [
      { from: "student", text: "Why not C?" },
      { from: "karman", text: "Read it again." },
    ]);
  });

  it("says when there are none left, and gives the words back when it did not go through", async () => {
    let result: Awaited<ReturnType<AskHost>> = { ok: false, why: "error" };
    show("word", { onAsk: async () => result });
    await ask("Why not C?");
    expect(screen.getByRole("alert")).toHaveTextContent("Try again");
    expect(bar()).toHaveValue("Why not C?");
    result = { ok: false, why: "limit" };
    await ask("Why not C?");
    expect(bar()).toBeNull();
    expect(screen.getByText("No questions left today")).toBeInTheDocument();
  });

  it("takes the idea back in the student's own words, once a miss has been talked over", async () => {
    const onAsk = vi.fn<AskHost>(async (_, said) =>
      said.how === "back"
        ? { ok: true, reply: "Yes, exactly.", left: 1, gotIt: true }
        : { ok: true, reply: "It turns there.", left: 2 }
    );
    show("word", { onAsk });
    const offer = () => screen.queryByRole("button", { name: "Say it in your own words" });
    expect(offer()).toBeNull();
    await ask("Why not C?");
    fireEvent.click(offer()!);
    const back = screen.getByRole("textbox", { name: "Say it in your own words" });
    fireEvent.change(back, { target: { value: "The sentence turns, so the word does too." } });
    await act(async () => void fireEvent.submit(back.closest("form")!));
    expect(onAsk.mock.lastCall?.[1]).toMatchObject({ how: "back" });
    // the reply is there to read, though the page was drawn again as it arrived
    const reply = screen.getByText(/exactly/).closest("p")!;
    await waitFor(() => expect(getComputedStyle(reply).opacity).toBe("1"));
    // they have it: the bar is for questions again, and the offer has done its work
    expect(bar()).toBeInTheDocument();
    expect(offer()).toBeNull();
  });

  it("has no microphone unless the server says so and the browser can record", async () => {
    show("word", { onAsk: vi.fn() });
    expect(screen.queryByRole("button", { name: "Ask out loud" })).toBeNull();
  });

  it("keeps the host's own part under it", () => {
    const pane = show("word", { onAsk: vi.fn(), explanationAfter: <button>One like it</button> });
    const after = within(pane).getByRole("button", { name: "One like it" });
    expect(bar()!.compareDocumentPosition(after)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

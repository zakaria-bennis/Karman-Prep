// @vitest-environment jsdom
// The explanation as a student meets it, on the approved questions of /dev/explain-ways and, for the older
// explanations the bank still holds, those of /dev/explanation-layouts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleQuestion, sampleReview } from "@/app/dev/explanation-layouts/sample";
import { LAYOUT_SAMPLES, SAMPLE_KEYS, type SampleKey } from "@/app/dev/explanation-layouts/samples";
import { GUIDES, questionOf } from "@/app/dev/explain-ways/samples";
import { loadFigureEngine } from "@/components/learn/figures/engine-loader";
import { uncolored } from "@/lib/explanations/guide";
import { modeFor } from "@/lib/quiz/mode";
import type { StudentQuizReview } from "@/types/quiz";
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
beforeEach(() => {
  sessionStorage.clear();
  typed.calls = [];
});

/** One of the approved explanations (/dev/explain-ways), answered. */
function showGuide(key: string, right = false, over: Partial<QuizShellProps> = {}) {
  const s = GUIDES[key];
  const q = questionOf(key, s);
  const review: StudentQuizReview = {
    correct_answer: s.correct,
    numeric_tolerance: null,
    explanation_text: "",
    explanation_per_choice: null,
    desmos_strategy: null,
    explanation_parts: s.guide,
    isCorrect: right,
    studentAnswer: right ? s.correct : s.picked,
  };
  render(
    <QuizShell
      mode={modeFor("skill", { hasTutor: false })}
      questions={[q]}
      attemptKey={`g-${Math.random()}`}
      index={0}
      section="Practice"
      onNavigate={vi.fn()}
      onSubmit={vi.fn()}
      reviews={{ [q.id]: review }}
      {...over}
    />
  );
  return screen.getByRole("region", { name: "Explanation" });
}
const row = (letter: string) =>
  document.querySelector<HTMLElement>(`[data-ink-choice="${letter}"]`)!;
const headings = (pane: HTMLElement) =>
  within(pane)
    .getAllByRole("heading")
    .map((h) => h.textContent);
const stepsOf = (pane: HTMLElement) => [...pane.querySelectorAll<HTMLElement>("ol li > button")];
const flat = (text: string | null) => (text ?? "").replace(/\s+/g, " ");

describe("the explanation", () => {
  it("says why the student's answer is wrong, then the solution, then what to do next time", () => {
    const { picked } = GUIDES.grammar;
    const pane = showGuide("grammar");
    expect(headings(pane)).toEqual([
      "Explanation",
      `Why ${picked} is wrong`,
      "Solution",
      "Next time",
    ]);
    // it opens on their mistake, not on the solution
    expect(within(pane).getAllByRole("button", { pressed: true })).toHaveLength(2);
    expect(stepsOf(pane).every((b) => b.getAttribute("aria-pressed") === "false")).toBe(true);
  });

  it("goes straight to the solution after a right answer, until a wrong choice is asked about", () => {
    const { picked } = GUIDES.grammar;
    const pane = showGuide("grammar", true);
    expect(headings(pane)).toEqual(["Explanation", "Solution", "Next time"]);
    expect(stepsOf(pane)[0]).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(row(picked)).getByRole("button", { name: `Why ${picked} is wrong` }));
    expect(headings(pane)[1]).toBe(`Why ${picked} is wrong`);
  });

  it("says the math of a step aloud: a button's own math is left out by a screen reader", () => {
    const sample = GUIDES.grammar;
    const guide = sample.guide as { steps: object[] };
    const steps = [{ lead: "Divide", math: "x = \\frac{6}{2}", say: "So {1:\\(x\\)} is 3." }];
    GUIDES.sums = { ...sample, guide: { ...guide, steps } };
    const [step] = stepsOf(showGuide("sums", true));
    delete GUIDES.sums;
    expect(step).toHaveAccessibleName(/x equals 6 over 2 Divide So x is 3\./);
  });

  it("prints the short list of choices again only when a step rules another one out", () => {
    const sample = GUIDES.vocabulary;
    const guide = sample.guide as { steps: object[] };
    const outs = [["B"], ["B"], ["B", "C"]];
    const steps = guide.steps.map((s, i) => ({ ...s, out: outs[i] }));
    GUIDES.listed = { ...sample, guide: { ...guide, steps } };
    const shown = stepsOf(showGuide("listed", true));
    delete GUIDES.listed;
    expect(shown.map((b) => !!b.querySelector("[data-out]"))).toEqual([true, false, true]);
    // the right choice turns green in the list of the last step, not before
    const green = shown.map((b) => b.querySelector("[data-right]")?.textContent?.trim()[0] ?? "");
    expect(green).toEqual(["", "", sample.correct]);
  });

  it("lists all four choices whenever it lists any, with the ruled-out ones dimmed", () => {
    const sample = GUIDES.purpose;
    const letters = [..."ABCD"];
    const wrong = letters.filter((l) => l !== sample.correct);
    const right = sample.choices[letters.indexOf(sample.correct)].split(" ");
    const [first, rest] = [right.slice(0, 3).join(" "), right.slice(4, 8).join(" ")];
    const guide = sample.guide as { parts: object; steps: { tint?: object; out?: string[] }[] };
    const parts = {
      ...guide.parts,
      first: { in: sample.correct, words: first },
      rest: { in: sample.correct, words: rest },
    };
    const end = guide.steps.length - 1;
    const steps = guide.steps.map((s, i) => ({
      ...s,
      tint: i === end ? { first: "good", rest: "good" } : i === end - 1 ? { first: "good" } : {},
      out: i === end ? wrong : i === end - 1 ? wrong.slice(0, 1) : [],
    }));
    const listsOf = (choices: string[]) => {
      GUIDES.whole = { ...sample, choices, guide: { ...guide, parts, steps } };
      const pane = showGuide("whole", true);
      const lists = stepsOf(pane).map((b) => [...b.querySelectorAll<HTMLElement>("[data-choice]")]);
      delete GUIDES.whole;
      return lists;
    };
    // too long to be printed in full, so words of them are quoted
    const long = listsOf(sample.choices.map((c) => `${c}, ${"and so on ".repeat(12)}`));
    for (const list of long.slice(end - 1))
      expect(list.map((r) => r.dataset.choice)).toEqual(letters);
    const dimmed = (list: HTMLElement[]) =>
      list.filter((r) => "out" in r.dataset).map((r) => r.dataset.choice);
    expect(dimmed(long[end - 1])).toEqual(wrong.slice(0, 1));
    expect(dimmed(long[end])).toEqual(wrong);
    expect(long[end].filter((r) => "right" in r.dataset).map((r) => r.dataset.choice)).toEqual([
      sample.correct,
    ]);
    // of the right one, at the end, also the words an earlier step has lit
    const marks = [...long[end][letters.indexOf(sample.correct)].querySelectorAll("mark")];
    expect(marks.map((m) => m.textContent)).toEqual([first, rest]);
  });

  it("prints short choices in full in that list, in their own words", () => {
    const sample = GUIDES.purpose;
    const guide = sample.guide as { parts: object; steps: { tint?: object; out?: string[] }[] };
    const choices = [
      "It names a bird.",
      "It gives a year.",
      "It asks a favor.",
      "It ends a story.",
    ];
    const end = guide.steps.length - 1;
    const parts = { some: { in: sample.correct, words: "It" } };
    const steps = guide.steps.map((s, i) => ({ ...s, tint: i === end ? { some: "good" } : {} }));
    GUIDES.brief = { ...sample, choices, guide: { ...guide, parts, steps } };
    const rows = stepsOf(showGuide("brief", true))[end].querySelectorAll("[data-choice]");
    delete GUIDES.brief;
    expect([...rows].map((r) => r.textContent)).toEqual(choices.map((c, i) => "ABCD"[i] + c));
  });

  it("prints long choices in full when two of them would come down to the same words", () => {
    const sample = GUIDES.purpose;
    const guide = sample.guide as { parts: object; steps: { tint?: object; out?: string[] }[] };
    const start = "The small bird that the author of the text describes in the first sentence";
    const choices = [
      `${start} was seen near the river by a group of students.`,
      `${start} was seen near the river by a retired teacher.`,
      `A long winter kept the travelers away from the village, ${"mile after mile of it, ".repeat(6)}until spring.`,
      "The letter that arrived in the spring explained why the family had decided to leave the city, and also why no one in the village had heard from any of them since.",
    ];
    const end = guide.steps.length - 1;
    const parts = { some: { in: "C", words: "A long winter" } };
    const steps = guide.steps.map((s, i) => ({
      ...s,
      out: [],
      tint: i === end ? { some: "bad" } : {},
    }));
    GUIDES.twice = { ...sample, choices, guide: { ...guide, parts, steps } };
    const rows = [...stepsOf(showGuide("twice", true))[end].querySelectorAll("[data-choice]")];
    delete GUIDES.twice;
    const words = rows.map((r) => r.textContent?.slice(1));
    expect(words.slice(0, 2)).toEqual(choices.slice(0, 2));
    expect(words[2]).toMatch(/^A long winter kept the travelers .*\s…$/);
    expect(words[3]).toMatch(/^The letter that arrived .*…$/);
  });

  it("never puts a reason inside a choice", () => {
    showGuide("grammar");
    const words = Object.fromEntries("ABCD".split("").map((l) => [l, row(l).textContent]));
    fireEvent.click(within(row("C")).getByRole("button", { name: "Why C is wrong" }));
    for (const l of "ABCD") expect(row(l).textContent).toBe(words[l]);
  });

  it("puts a choice into the blank, and the right one at the end", () => {
    const pane = showGuide("grammar");
    const blank = () => document.querySelector("[data-blank-fill]");
    fireEvent.click(stepsOf(pane).at(-1)!);
    expect(blank()).toHaveTextContent("attracts");
    expect(blank()).toHaveAttribute("data-blank-fill", "good");
  });

  it("leaves the blank open in a sentence the explanation quotes", () => {
    const { grammar } = GUIDES;
    const guide = grammar.guide as { steps: object[] };
    const steps = guide.steps.map((s) => ({
      ...s,
      say: "What is left is “the light ______ moths.”",
    }));
    GUIDES.quoted = { ...grammar, guide: { ...guide, steps } };
    const pane = showGuide("quoted");
    delete GUIDES.quoted;
    fireEvent.click(stepsOf(pane).at(-1)!);
    expect(document.querySelector("[data-blank-fill]")).toHaveTextContent("attracts");
    expect(pane.querySelector("[data-blank-fill]")).toBeNull();
    expect(pane.querySelector("[data-blank]")).not.toBeNull();
  });

  it("names each choice's class and rules choices out as the steps go", () => {
    const { correct } = GUIDES.transition;
    const pane = showGuide("transition");
    const gone = () => "ABCD".split("").filter((l) => row(l).dataset.ruledOut);
    expect(document.querySelectorAll("[data-choice-kind]")).toHaveLength(4);
    let last = 0;
    for (const step of stepsOf(pane)) {
      fireEvent.click(step);
      expect(gone()).not.toContain(correct);
      expect(gone().length).toBeGreaterThanOrEqual(last);
      last = gone().length;
    }
    expect(last).toBe(3);
  });

  it("reddens a wrong choice's class only when the class is what rules it out", () => {
    const { guide } = GUIDES.transition;
    const inD = (guide as { wrong: { answer: string; kinds?: object }[] }).wrong.find(
      (w) => w.answer === "D"
    )!;
    const red = (letter: string) => {
      fireEvent.click(within(row(letter)).getByRole("button", { name: `Why ${letter} is wrong` }));
      return row(letter).querySelector("[data-choice-kind]")!.hasAttribute("data-bad");
    };
    const { kinds } = inD;
    showGuide("transition");
    expect([red("A"), red("D")]).toEqual([true, true]);
    cleanup();
    // the right choice's own class, and no narrower one named: the words after it are the fault
    delete inD.kinds;
    try {
      showGuide("transition");
      expect([red("A"), red("D")]).toEqual([true, false]);
    } finally {
      inD.kinds = kinds;
    }
  }, 20_000);

  it("builds the question's own figure with the steps", () => {
    const pane = showGuide("geometry");
    const stage = () => document.querySelector("[data-stage]")?.getAttribute("data-stage");
    const seen = stepsOf(pane).map((step) => {
      fireEvent.click(step);
      return stage();
    });
    expect(new Set(seen).size).toBeGreaterThan(1);
  });

  it("explains a choice again under its new letter when the choices are shuffled", () => {
    const { choices, guide, correct } = GUIDES.transition;
    const wrong = (guide as { wrong: { answer: string; say: string }[] }).wrong;
    const pane = showGuide("transition", false, { shuffleSeed: "someone" });
    const seen = "ABCD".split("").map((letter) => {
      const words = row(letter).querySelector("[data-choice-words]")!.textContent!;
      const own = "ABCD"[choices.indexOf(words)];
      if (own !== correct) {
        fireEvent.click(
          within(row(letter)).getByRole("button", { name: `Why ${letter} is wrong` })
        );
        const first = uncolored(wrong.find((w) => w.answer === own)!.say).split(". ")[0];
        expect(flat(pane.textContent)).toContain(flat(first));
      }
      return own;
    });
    expect(seen.join("")).not.toBe("ABCD");
  });
});

describe("an older explanation", () => {
  it.each(SAMPLE_KEYS.filter((k) => k !== "loose"))("reads %s in the same shape", (key) => {
    const pane = show(key);
    // one that has the calculator opens on it, with the work by hand a tap away
    const hand = within(pane).queryByText("By hand")?.closest("button");
    if (hand) fireEvent.click(hand);
    expect(headings(pane)).toContain("Solution");
    expect(stepsOf(pane).length).toBeGreaterThan(0);
  });

  it("answers the student's own answer, and nobody else's", () => {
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
    expect(pane).toHaveTextContent("You read it as well known.");
    expect(pane).not.toHaveTextContent("You read it as slow.");
  });

  it("holds every word of the bank's own text", () => {
    const pane = show("boundaries", { parts: false });
    let page = document.body.textContent!;
    for (const b of within(pane).queryAllByRole("button", { name: /^Why . is wrong$/ })) {
      fireEvent.click(b);
      page += document.body.textContent!;
    }
    const words = LAYOUT_SAMPLES.boundaries.plain.toLowerCase().match(/[a-z]{4,}/g)!;
    for (const w of words.filter((x) => !["others", "wrong", "asks"].includes(x)))
      expect(page.toLowerCase()).toContain(w);
  });

  it("is shown as it is written when it cannot be read", () => {
    const pane = show("loose", { parts: false });
    expect(headings(pane)).toEqual(["Explanation"]);
    expect(pane.textContent).toContain("Substituting 3 for x");
  });
});

describe("the calculator", () => {
  it("opens first, types by itself, and gives way to the work by hand", async () => {
    const pane = showGuide("words", false, { hasCalculator: true });
    const lines = (GUIDES.words.guide as { calculator: { line?: string }[] }).calculator;
    const typing = lines.flatMap((l) => (l.line ? [l.line] : []));
    await waitFor(() => expect(typed.calls.at(-1)).toContain(typing.at(-1)), { timeout: 30_000 });
    for (const line of typing) expect(typed.calls.join("\n")).toContain(line);
    fireEvent.click(within(pane).getByRole("button", { name: "By hand" }));
    expect(headings(pane)).toContain("Solution");
    expect(stepsOf(pane).length).toBeGreaterThan(1);
  }, 60_000);
});

describe("the ask bar", () => {
  const bar = () => screen.queryByRole("textbox", { name: "Ask about this question" });
  const ask = async (words: string) => {
    fireEvent.change(bar()!, { target: { value: words } });
    await act(async () => void fireEvent.submit(bar()!.closest("form")!));
  };

  it("is not there while the server has it off, or with nowhere to send a question", () => {
    show("word", { onAsk: vi.fn<AskHost>() }, false);
    expect(bar()).toBeNull();
  });
  it("is not there without a host", () => {
    show("word");
    expect(bar()).toBeNull();
  });
  it("says under the bar that its answers are automated", () => {
    show("word", { onAsk: vi.fn<AskHost>() });
    expect(bar()).not.toBeNull();
    expect(screen.getByText("Answers here are automated, not from a person.")).toBeInTheDocument();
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
    show("word", { onAsk: vi.fn<AskHost>() });
    expect(screen.queryByRole("button", { name: "Ask out loud" })).toBeNull();
  });

  it("speaks first after a second miss on the same idea, and asks about the step that is pressed", async () => {
    const onAsk = vi.fn<AskHost>(async () => ({ ok: true, reply: "Read it again.", left: 2 }));
    const pane = show("word", { onAsk, missedBefore: true });
    const group = within(pane).getByRole("group", { name: /missed the same idea twice/ });
    const [first] = within(group).getAllByRole("button");
    await act(async () => void fireEvent.click(first));
    expect(onAsk.mock.lastCall?.[1]).toMatchObject({ how: "ask" });
    expect(JSON.stringify(onAsk.mock.lastCall?.[1])).toContain(first.textContent!);
    expect(within(pane).queryByRole("group", { name: /missed the same idea twice/ })).toBeNull();
  });

  it("keeps the next question over it", () => {
    const pane = show("word", {
      onAsk: vi.fn<AskHost>(),
      explanationAfter: <button>One like it</button>,
    });
    const after = within(pane).getByRole("button", { name: "One like it" });
    expect(bar()!.compareDocumentPosition(after)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });
});

describe("this looks wrong", () => {
  const host = (sent: boolean, urgent?: true): AskHost =>
    Object.assign(
      vi.fn(async () => ({ ok: true as const, reply: "The radius is 12.", left: 5, urgent })),
      { looksWrong: vi.fn(async () => sent) }
    );
  const ask = async (words: string) => {
    fireEvent.change(screen.getByLabelText("Ask about this question"), {
      target: { value: words },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    // written out word by word, so it is read as a whole
    await waitFor(() => expect(screen.getByRole("log")).toHaveTextContent("The radius is 12."));
  };

  it("sends the question and the answer, says a person will check it, and is not offered twice", async () => {
    const onAsk = host(true);
    show("word", { onAsk });
    expect(screen.queryByRole("button", { name: "This looks wrong" })).toBeNull();
    await ask("Why 12?");
    fireEvent.click(screen.getByRole("button", { name: "This looks wrong" }));
    await screen.findByText("Thank you. A person will check this answer.");
    expect(onAsk.looksWrong).toHaveBeenCalledWith("explained-word", "Why 12?", "The radius is 12.");
    expect(screen.queryByRole("button", { name: "This looks wrong" })).toBeNull();
  });

  it("can be pressed again when it did not go through", async () => {
    const onAsk = host(false);
    show("word", { onAsk });
    await ask("Why 12?");
    fireEvent.click(screen.getByRole("button", { name: "This looks wrong" }));
    fireEvent.click(await screen.findByRole("button", { name: /did not go through/ }));
    await waitFor(() => expect(onAsk.looksWrong).toHaveBeenCalledTimes(2));
  });

  it("brings the newest question to the top of the talk, so its answer is seen", async () => {
    const to = vi.fn();
    const real = Element.prototype.scrollTo;
    Element.prototype.scrollTo = to as typeof real;
    // each question lies 200 further down
    const rects = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element
    ) {
      const at = [...document.querySelectorAll("[data-asked]")].indexOf(this);
      return { top: at < 0 ? 100 : 100 + (at + 1) * 200 } as DOMRect;
    });
    try {
      show("word", { onAsk: host(true) });
      await ask("Why 12?");
      await ask("And why not 6?");
      expect(to.mock.calls.at(-1)![0]).toMatchObject({ top: 400 - 14 });
    } finally {
      rects.mockRestore();
      Element.prototype.scrollTo = real;
    }
  });

  it("is not under an answer to a student in danger", async () => {
    show("word", { onAsk: host(true, true) });
    await ask("Words");
    expect(screen.queryByRole("button", { name: "This looks wrong" })).toBeNull();
  });

  it("what was decided is told under the first explanation opened, and marked as seen once", async () => {
    const onSaw = vi.fn(async () => {});
    const verdicts = [
      { id: "v1", asked: "Why is r 6?", karmanWas: "wrong" as const, words: "The radius is 6." },
    ];
    const sample = LAYOUT_SAMPLES.word;
    const q = sampleQuestion("word", sample);
    const draw = (attempt: string) => (
      <AskBarOn on verdicts={verdicts} onSaw={onSaw}>
        <QuizShell
          key={attempt}
          mode={modeFor("skill", { hasTutor: false })}
          questions={[q]}
          attemptKey={attempt}
          index={0}
          section="Practice"
          onNavigate={vi.fn()}
          onSubmit={vi.fn()}
          onAsk={host(true)}
          reviews={{ [q.id]: sampleReview(sample, { parts: true, right: false }) }}
        />
      </AskBarOn>
    );
    const { rerender } = render(draw("a"));
    expect(await screen.findByText("The radius is 6.")).toBeInTheDocument();
    expect(screen.getByText(/You were right to question this answer/)).toBeInTheDocument();
    rerender(draw("b"));
    expect(onSaw).toHaveBeenCalledTimes(1);
    expect(onSaw).toHaveBeenCalledWith(["v1"]);
  });
});

it("sets a step's equation under its words where it has no column of its own", () => {
  const css = readFileSync(join(__dirname, "panel.module.css"), "utf8");
  expect(css).toMatch(/\.parts:not\(\[data-math\]\) \.math \{\s*display: block;/);
});

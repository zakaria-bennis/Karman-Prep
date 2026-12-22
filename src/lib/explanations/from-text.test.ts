/*
 * The bank's plain explanations, read into the short view and the stops. The texts here are invented:
 * the ones written for /dev/explanation-layouts, one odd case at a time, and a few hundred made by the
 * Math generator, which writes in the bank's shape.
 */
import { describe, expect, it } from "vitest";
import { LAYOUT_SAMPLES, SAMPLE_KEYS, type SampleKey } from "@/app/dev/explanation-layouts/samples";
import { sampleQuestion, sampleReview } from "@/app/dev/explanation-layouts/sample";
import { buildItem, isItem } from "@/lib/generator/math/core/build";
import { MATH_TEMPLATES } from "@/lib/generator/math/registry";
import { explanationProblems } from "./check";
import { explanationView } from "./explain";
import {
  calculatorStops,
  choiceNamed,
  fewWords,
  leadOf,
  viewFromText,
  type ExplainedQuestion,
} from "./from-text";
import type { ExplanationView } from "./view";

const viewOf = (key: SampleKey, parts = false) => {
  const s = LAYOUT_SAMPLES[key];
  return explanationView(sampleQuestion(key, s), sampleReview(s, { parts, right: false }), s.skill);
};

/** Every word and number of a text, however it is spaced or marked. */
const wordsIn = (text: string): string[] =>
  text
    .replace(/\\[a-zA-Z]+|[\\{}$()]/g, " ")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];

/** What the bank's own section titles say, which the screen says its own way. */
const TITLES =
  /^(?:What it asks|Rule|Test|This sentence|Check|A common slip|Tip|Watch out):|^Why the other(?:s| answers| choices) are wrong:|^The answer is|^\d+\.\s/gim;

/** The words of the explanation that can be read nowhere on the screen. */
function lost(source: string, view: ExplanationView, choices: string[]): string[] {
  const shown = [
    ...view.stops.flatMap((s) => [s.label ?? "", s.text, ...s.math, ...s.bullets]),
    ...Object.values(view.slips).map((s) => s?.full ?? ""),
    // a reason's own choice is named by the choice it is on
    ...choices,
  ].join(" \n ");
  const left = new Map<string, number>();
  for (const w of wordsIn(shown)) left.set(w, (left.get(w) ?? 0) + 1);
  return wordsIn(source.replace(TITLES, " ")).filter((w) => {
    const n = left.get(w) ?? 0;
    if (n) left.set(w, n - 1);
    // "This doubles 4" keeps its words; a repeat of a choice's name may be said once
    return !n && !wordsIn(choices.join(" ")).includes(w);
  });
}

describe("the bank's shape", () => {
  it("loses no word of any sample", () => {
    for (const key of SAMPLE_KEYS) {
      const s = LAYOUT_SAMPLES[key];
      const view = viewOf(key);
      if (key === "loose") {
        expect(view).toBeNull();
        continue;
      }
      expect(view, key).not.toBeNull();
      expect(lost(s.plain, view!, s.choices), key).toEqual([]);
    }
  });

  it("puts a few words on every wrong choice and none on the right one", () => {
    for (const key of SAMPLE_KEYS.filter((k) => k !== "loose")) {
      const s = LAYOUT_SAMPLES[key];
      const wrong = s.choices.map((_, i) => "ABCD"[i]).filter((l) => l !== s.correct);
      expect(Object.keys(viewOf(key)!.slips).sort(), key).toEqual(wrong);
    }
  });

  it("follows the letters on screen when the choices are shuffled", () => {
    const s = LAYOUT_SAMPLES.word;
    const q = sampleQuestion("word", s);
    const turned = {
      ...q,
      answer_choices: q.answer_choices.map((c, i) => ({
        ...c,
        choice_text: q.answer_choices[(i + 1) % 4].choice_text,
      })),
    };
    const view = explanationView(turned, {
      ...sampleReview(s, { parts: false, right: false }),
      correct_answer: "A",
    });
    expect(view!.slips.B?.few).toBe("Means well known; nothing says who knows the method");
    expect(view!.slips.A).toBeUndefined();
  });

  it("draws the sentence, the link, the goal, the numbers and the work", () => {
    expect(viewOf("boundaries")!.short).toMatchObject({
      rule: "A semicolon joins two complete sentences.",
      sentence: { before: "It burned whale ", fill: "oil; keepers" },
    });
    expect(viewOf("meaning")!.short.sentence).toMatchObject({ fill: "plain", means: "Obvious" });
    expect(viewOf("transition")!.short).toMatchObject({
      say: "The second goes against the first.",
      ideas: { link: { word: "However", means: "Contrast" } },
    });
    expect(viewOf("notes")!.short.goal).toBe(
      "emphasize a difference in what the two instruments are made of"
    );
    expect(viewOf("notes")!.words.map((w) => w.quote)).toEqual([
      "while.",
      "The tin whistle is made of metal and has six finger holes.",
      "The bansuri is made from a single piece of bamboo and has six or seven finger holes.",
    ]);
    expect(viewOf("data")!.short.values.map((v) => `${v.row} ${v.value}`)).toEqual([
      "Harrow Bay 41",
      "Harrow Bay 62",
      "Tern Point 38",
      "Tern Point 37",
    ]);
    expect(viewOf("bars")!.values.map((v) => `${v.row} ${v.column}`)).toEqual([
      "Dell Before",
      "Dell After",
      "Ames Before",
      "Ames After",
    ]);
    expect(viewOf("linear")!.short.work.map((w) => w.math)).toEqual([
      "3x - 12 = x + 10",
      "2x - 12 = 10",
      "2x = 22",
      "x = 11",
    ]);
    expect(viewOf("typed")!.short.answer).toBe("\\(22\\)");
    expect(viewOf("texts")!.short.ideas?.first.label).toBe("Text 1");
  });

  it("lights only words that are in the passage", () => {
    expect(viewOf("reading")!.words).toEqual([
      { quote: "many kinds die off where the air carries soot or sulfur.", stop: 1 },
      { quote: "a fair estimate of how polluted the air there has been.", stop: 2 },
    ]);
    // “exact” is the student's own word for the blank, not the passage's
    expect(viewOf("word")!.words).toHaveLength(1);
  });

  it("keeps the calculator's lines as steps", () => {
    expect(viewOf("percent")!.calculatorStops.map((s) => s.n)).toEqual([1, 2]);
    expect(
      calculatorStops("Type y = 2x. Then read where it crosses 6.").map((s) => s.text)
    ).toEqual(["Type y = 2x.", "Then read where it crosses 6."]);
    expect(calculatorStops("  ")).toEqual([]);
  });
});

describe("an explanation in parts", () => {
  it("passes its own checks in every sample that has one", () => {
    for (const key of SAMPLE_KEYS) {
      const s = LAYOUT_SAMPLES[key];
      if (s.parts)
        expect(explanationProblems(sampleQuestion(key, s), s.correct, s.parts), key).toEqual([]);
    }
  });
  it("is drawn as it says", () => {
    const view = viewOf("system", true)!;
    expect(view.short.say).toContain("the point on both lines");
    expect(view.calculator).toHaveLength(3);
    expect(view.stops.at(-1)).toMatchObject({ label: "Tip", n: null });
    expect(viewOf("texts", true)!.short.ideas?.link.means).toBe("Yes, but");
  });
  it("falls back to the plain text when it is not one", () => {
    const s = LAYOUT_SAMPLES.word;
    const review = { ...sampleReview(s, { parts: false, right: false }) };
    const view = explanationView(sampleQuestion("word", s), {
      ...review,
      explanation_parts: { v: 1, short: "x", steps: [{ title: "No words" }] },
    });
    expect(view!.short.say).toBe("Only “accurate” means coming very close to the target.");
  });
});

describe("odd texts", () => {
  const q: ExplainedQuestion = sampleQuestion("word", LAYOUT_SAMPLES.word);
  const read = (explanation_text: string, extra = {}) =>
    viewFromText(q, { explanation_text, correct_answer: "B", ...extra }, "word");

  it("are not guessed at", () => {
    for (const text of [
      "",
      "   ",
      "It is accurate.",
      "The answer is B.",
      "Paragraph one about ants.\n\nParagraph two about the sun.",
      "Why the others are wrong:\n• “gradual”: slow.",
    ])
      expect(read(text), text).toBeNull();
  });
  it("keep a reason that names no choice in the list", () => {
    const view = read(
      "1. Read it. The ant is exact.\n\nWhy the others are wrong:\n• Too slow: it is not about speed.\n• “costly”: no price is given."
    )!;
    expect(view.slips.D?.full).toBe("No price is given.");
    expect(view.stops.at(-1)).toMatchObject({
      label: "Other choices",
      bullets: ["Too slow: it is not about speed."],
    });
  });
  it("take the old notes on each choice", () => {
    const view = read("1. Read it. The ant is exact.", {
      explanation_per_choice: { A: "It means slowly.", B: "Right.", C: "" },
    })!;
    expect(view.slips).toEqual({ A: { few: "It means slowly", full: "It means slowly." } });
  });
  it("read curly, straight and missing quote marks, and letters", () => {
    const choices = q.answer_choices;
    for (const name of ["“costly”", '"costly"', "costly", "D", "Costly"])
      expect(choiceNamed(name.replace(/^[“"]|[”"]$/g, ""), choices), name).toBe("D");
    const math = ["\\(\\frac{3}{4}\\)", "$0.75x$", "3/5", "1,200"].map((choice_text, i) => ({
      letter: "ABCD"[i],
      choice_text,
    }));
    expect(choiceNamed("\\(\\dfrac{3}{4}\\)", math)).toBe("A");
    expect(choiceNamed("0.75x", math)).toBe("B");
    expect(choiceNamed("\\(\\frac{3}{5}\\)", math)).toBe("C");
    expect(choiceNamed("\\(1{,}200\\)", math)).toBe("D");
    expect(choiceNamed("0.8", math)).toBeNull();
  });
});

describe("fewWords", () => {
  it.each([
    [
      "this doubles 4 instead of squaring it, which gives 8 − 3.",
      "Doubles 4 instead of squaring it, which gives 8 − 3",
    ],
    [
      "this is the value of \\(3x\\), not of \\(x\\). The last step was skipped.",
      "The value of \\(3x\\), not of \\(x\\)",
    ],
    [
      "this comes from adding \\(5\\) instead of subtracting it.",
      "Adding \\(5\\) instead of subtracting it",
    ],
    [
      "the coral reacted to the heat; nothing at all in the text says that it was unaffected.",
      "The coral reacted to the heat",
    ],
    [
      "resisting means pushing back without changing, but the text describes change.",
      "Resisting means pushing back without changing, but the text describes change",
    ],
    ["this choice is too strong.", "This choice is too strong"],
    ["this was true of the old bridge.", "This was true of the old bridge"],
    ["the U.S. count left them out.", "The U.S. count left them out"],
  ])("%s", (full, few) => expect(fewWords(full)).toBe(few));
});

describe("leadOf", () => {
  it.each([
    ["Find the clue. The text says so.", "Find the clue."],
    ["Subtract \\(5\\) from both sides: \\(3x = 15\\).", "Subtract \\(5\\) from both sides:"],
    ["The ratio is \\(2.5:1\\), so there are more boys than girls in the class.", ""],
    ["Read it.", ""],
    [
      "The sentence before the blank talks about how long the bridge had stood there. So it is old.",
      "",
    ],
  ])("%s", (text, lead) => expect(text.slice(0, leadOf(text))).toBe(lead));
});

describe("the Math generator's explanations", () => {
  const items = MATH_TEMPLATES.flatMap((t) =>
    [11, 29].flatMap((seed) => {
      const item = buildItem(t, seed);
      return isItem(item) ? [item] : [];
    })
  );
  const read = (item: (typeof items)[number]) => {
    const choices = item.choices.map((c, i) => ({ letter: "ABCD"[i], choice_text: c.text }));
    const correct =
      item.format === "mc" ? "ABCD"[item.choices.findIndex((c) => c.correct)] : item.key;
    const question: ExplainedQuestion = {
      subject: "math",
      answer_format: item.format === "mc" ? "multiple_choice" : "numeric_entry",
      question_text: item.stem,
      passage: null,
      passage_a: null,
      passage_b: null,
      passage_intro: null,
      figure_kind: null,
      figure_table_data: null,
      figure_chart_data: null,
      figure_spec: null,
      answer_choices: choices,
    };
    return viewFromText(
      question,
      { explanation_text: item.explanation, correct_answer: correct },
      "math"
    );
  };

  it("are all read, with every word kept", () => {
    expect(items.length).toBeGreaterThan(150);
    for (const item of items) {
      const view = read(item);
      expect(view, item.explanation).not.toBeNull();
      expect(
        lost(
          item.explanation,
          view!,
          item.choices.map((c) => c.text)
        ),
        item.explanation
      ).toEqual([]);
    }
  });
  it("never stop short of where the last step comes out", () => {
    const said = {
      explanation:
        "What it asks: the value of $x + 24$.\n\n1. Treat the chunk as one unknown: let $u = x + 24$. The equation becomes $-3u - 7 = \\frac{u}{2}$.\n2. Clear the fraction: multiply every term by 2: $-6u - 14 = u$.\n3. Collect the $u$-terms: $-14 = 7u$, so $u = -2$.\n\nCheck: it matches.",
    };
    const view = read({
      ...items.find((i) => i.format === "mc")!,
      ...said,
    });
    expect(view!.short.work.map((w) => w.math).slice(-2)).toEqual(["-14 = 7u", "u = -2"]);
  });
  it("find their choice nearly every time", () => {
    const wrong = items.filter((i) => i.format === "mc").length * 3;
    const placed = items.reduce((n, i) => n + Object.keys(read(i)!.slips).length, 0);
    expect(placed / wrong).toBeGreaterThan(0.98);
  });
  it("are short: at most five lines of work, or a sentence or two", () => {
    for (const item of items) {
      const { work, say } = read(item)!.short;
      expect(work.length || say, item.explanation).toBeTruthy();
      expect(work.length).toBeLessThanOrEqual(5);
    }
  });
});

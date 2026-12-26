import { describe, expect, it } from "vitest";
import { hintsOf, type HintedQuestion } from "./hints";

// Invented question and explanation.
const PARTS = {
  gone: { in: "text", words: "the well had been dry for years" },
  rope: { in: "question", words: "a coil of new rope" },
  wrong: { in: "B", words: "the village" },
};
const step = (say: string, over: object = {}) => ({ say, ...over });
const asked = (steps: object[], over: Partial<HintedQuestion> = {}): HintedQuestion => ({
  hint: "Ask why anyone would carry a rope to that place.",
  explanation_parts: { v: 2, parts: PARTS, wrong: [], steps, next: "Look for what does not fit." },
  correct_answer: "C",
  answer_choices: [
    { letter: "A", choice_text: "It describes the weather." },
    { letter: "B", choice_text: "It praises the village." },
    { letter: "C", choice_text: "It hints at a secret purpose." },
    { letter: "D", choice_text: "It explains a custom." },
  ],
  ...over,
});
const says = (q: HintedQuestion) => hintsOf(q).map((h) => h.say);
const LAST = step("So the sentence makes the reader wonder.");

describe("the hints of a question", () => {
  it("are its own hint, then the first two steps of its explanation in plain words", () => {
    const hints = hintsOf(
      asked([
        step("{1:The well} gives no water.", { tint: { gone: 1 } }),
        step("Yet the traveler brings a rope.", { tint: { gone: 1, rope: 2, wrong: "no" } }),
        step("A third thought."),
        LAST,
      ])
    );
    expect(hints.map((h) => h.say)).toEqual([
      "Ask why anyone would carry a rope to that place.",
      "The well gives no water.",
      "Yet the traveler brings a rope.",
    ]);
    // the first lights where step 1 looks; later ones what is new, and never a choice
    expect(hints.map((h) => h.spots)).toEqual([[PARTS.gone], [PARTS.gone], [PARTS.rope]]);
  });

  it("are the ones written for it, where it has them, and never light a choice", () => {
    const hints = [
      { say: "Look at the rope.", spots: [PARTS.rope, PARTS.wrong] },
      { say: "A dry well needs no rope.", spots: [PARTS.gone] },
    ];
    const q = asked([step("One."), step("Two."), LAST]);
    const parts = q.explanation_parts as object;
    expect(hintsOf({ ...q, explanation_parts: { ...parts, hints } })).toEqual([
      { say: "Look at the rope.", spots: [PARTS.rope] },
      { say: "A dry well needs no rope.", spots: [PARTS.gone] },
    ]);
    for (const bad of [[], [null], [{ say: " " }], "no"])
      expect(says({ ...q, explanation_parts: { ...parts, hints: bad } })).toHaveLength(3);
  });

  it("a hint that quotes the text lights those words", () => {
    const [first] = hintsOf(
      asked([step("One.", { tint: { gone: 1 } }), LAST], { hint: "Look at “new rope,” first." })
    );
    expect(first.spots).toEqual([{ in: "text", words: "new rope" }]);
  });

  it.each([
    ["names a choice", step("Choice C is close.")],
    ["crosses one out", step("The weather is never named.", { out: ["A"] })],
    ["fills the blank", step("Read it with the word in.", { fill: "secret" })],
    ["says a word only the right choice has", step("The purpose is kept from us.")],
    ["says a word of its family", step("The traveler is secretive.")],
    ["says a whole choice", step("At first it describes the weather.")],
    ["speaks of an earlier step", step("Use the well from the first step.")],
    ["is long", step("The well is dry. ".repeat(25))],
  ])("stop at a step that %s", (_, bad) => {
    expect(says(asked([bad, step("Yet a rope is brought."), LAST]))).toHaveLength(1);
    expect(says(asked([step("Yet a rope is brought."), bad, LAST]))).toHaveLength(2);
  });

  it("never say the last step, and stop before a typed answer however it is written", () => {
    const typed = { answer_choices: [], correct_answer: "25350" };
    expect(says(asked([LAST], typed))).toHaveLength(1);
    expect(says(asked([step("That makes \\(25{,}350\\)."), LAST], typed))).toHaveLength(1);
    expect(says(asked([step("That makes \\(253\\)."), LAST], typed))).toHaveLength(2);
    expect(
      says(asked([step("Now \\(\\frac{1}{3}\\)."), LAST], { ...typed, correct_answer: "1/3" }))
    ).toHaveLength(1);
  });

  it("never light the answer itself", () => {
    const q = asked([step("Find the amount asked for.", { tint: { n: 1, rope: 2 } }), LAST], {
      answer_choices: [],
      correct_answer: "363",
    });
    const parts = { ...PARTS, n: { in: "question", words: "363" } };
    const [first] = hintsOf({
      ...q,
      explanation_parts: { ...(q.explanation_parts as object), parts },
    });
    expect(first.spots).toEqual([PARTS.rope]);
  });

  it("an older explanation has its one hint, and a question without a hint has none", () => {
    expect(hintsOf(asked([], { explanation_parts: { v: 1 } }))).toEqual([
      { say: "Ask why anyone would carry a rope to that place.", spots: [] },
    ]);
    expect(hintsOf(asked([LAST], { hint: " " }))).toEqual([]);
  });
});

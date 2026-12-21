/** Every display rule catches the fault it is for, and leaves a right question alone. All invented. */
import { describe, expect, it } from "vitest";
import { isBlocking, questionDisplayProblems, type CheckedQuestion } from "./display-check";

const V = "figure-spec/1";
const answers = (texts: string[]): CheckedQuestion["answer_choices"] =>
  texts.map((choice_text, i) => ({ letter: "ABCD"[i], choice_text }) as never);

function question(over: Partial<CheckedQuestion>): CheckedQuestion {
  return {
    id: "q",
    subject: "math",
    answer_format: "multiple_choice",
    question_text: "If $2x + 3 = 11$, what is the value of $x$?",
    passage_intro: null,
    passage: null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    figure_spec: null,
    image_url: null,
    figure_svg: null,
    answer_choices: answers(["2", "3", "4", "5"]),
    ...over,
  } as CheckedQuestion;
}
const reading = (question_text: string, over: Partial<CheckedQuestion> = {}) =>
  question({
    subject: "reading",
    question_text,
    answer_choices: answers(["rare", "common", "loud", "small"]),
    ...over,
  });
const codes = (q: CheckedQuestion) => [...new Set(questionDisplayProblems(q).map((p) => p.code))];
const plane = (parts: object[], over: object = {}) => ({
  version: V,
  type: "plane",
  frame: { x: [-6, 6], y: [-6, 6], step: 2 },
  parts,
  labels: [],
  marks: [],
  ...over,
});

describe("questions that look right", () => {
  it("passes plain math, reading and a graph", () => {
    expect(codes(question({}))).toEqual([]);
    expect(
      codes(reading("The otters were ______ that year.\n\nWhich choice completes the text?"))
    ).toEqual([]);
    expect(
      codes(
        question({
          question_text: "The point shown lies on the graph of $f$. What is $f(3)$?",
          figure_kind: "chart",
          figure_spec: plane([{ kind: "point", id: "p", x: 3, y: 3 }]) as never,
        })
      )
    ).toEqual([]);
  });

  it("passes a data set that is shown in the words, and money", () => {
    expect(
      codes(question({ question_text: "1, 4, 9\n\nWhat is the mean of the data set shown?" }))
    ).toEqual([]);
    expect(
      codes(question({ question_text: "A pass costs $4 and a ride $2. What is $x$?" }))
    ).toEqual([]);
  });
});

it("passes a sentence stored in two halves, which the screen joins", () => {
  const ask = "\n\nWhich choice completes the text?";
  expect(codes(reading(`The museum bought the\n\npainting last year.${ask}`))).toEqual([]);
  expect(
    codes(question({ question_text: "It sold the\n\npainting for $x$. What is $x$?" }))
  ).toEqual([]);
});

describe("the words", () => {
  const cases: [string, string, CheckedQuestion][] = [
    [
      "math code left as typed",
      "raw_code",
      question({ question_text: "What is \\frac{1}{2} of 8?" }),
    ],
    [
      "math that cannot be drawn",
      "math_error",
      question({ question_text: "What is $\\frac{1}{$?" }),
    ],
    [
      "a table typed with bars",
      "typed_table",
      question({ question_text: "| x | y |\n| 1 | 2 |\n\nWhat is y?" }),
    ],
    [
      "underlined words that are not",
      "underline",
      reading("The fox ran.\n\nWhat does the underlined word mean?"),
    ],
    [
      "a table named and not there",
      "no_figure",
      question({ question_text: "The table shows two values of $x$. What is $y$?" }),
    ],
    [
      "a mark alone on a line",
      "lone_mark",
      reading("The fox ran home\n\n.\n\nWhich choice completes the text?"),
    ],
  ];
  it.each(cases)("catches %s", (_name, code, q) => expect(codes(q)).toContain(code));
});

describe("the answers", () => {
  it("catches an empty, a repeated and a missing answer", () => {
    expect(codes(question({ answer_choices: answers(["2", "", "4", "5"]) }))).toContain(
      "empty_choice"
    );
    expect(codes(question({ answer_choices: answers(["2", "2", "4", "5"]) }))).toContain(
      "twin_choices"
    );
    expect(codes(question({ answer_choices: answers(["2", "3", "4"]) }))).toContain("choice_count");
  });
  it("asks nothing of a typed-in answer", () => {
    expect(codes(question({ answer_format: "numeric_entry", answer_choices: [] }))).toEqual([]);
  });
});

describe("the figure", () => {
  const drawn = (figure_spec: object, question_text = "What is the value of $x$?") =>
    question({ figure_kind: "chart", figure_spec: figure_spec as never, question_text });

  it("catches a figure that cannot be drawn", () => {
    expect(codes(drawn({ version: V, type: "plane" }))).toContain("not_drawn");
  });
  it("catches a title that runs off a phone", () => {
    const spec = plane([{ kind: "text", id: "t", x: 0, y: 5 }], {
      labels: [
        { on: "t", text: "A Very Long Title That Nobody Could Fit Across One Narrow Phone" },
      ],
    });
    expect(codes(drawn(spec))).toContain("clipped");
  });
  it("passes a line through an axis number, which the drawing moves out of the way", () => {
    const found = questionDisplayProblems(
      drawn(
        plane([
          { kind: "point", id: "a", x: 2, y: -6 },
          { kind: "point", id: "b", x: 2.2, y: 6 },
          { kind: "line", id: "l", from: "a", to: "b" },
        ])
      )
    );
    expect(found).toEqual([]);
  });
});

it("stops a question for a fault on an ordinary phone, not for one only the narrowest shows", () => {
  expect(isBlocking({ code: "clipped", detail: "", at: ["phone", "small phone"] })).toBe(true);
  expect(isBlocking({ code: "clipped", detail: "", at: ["small phone"] })).toBe(false);
  expect(isBlocking({ code: "underline", detail: "" })).toBe(true);
  expect(isBlocking({ code: "crossed_text", detail: "", at: ["laptop"] })).toBe(true);
});

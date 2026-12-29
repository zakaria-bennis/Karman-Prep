// Made-up questions, written for these pictures. None comes from the question bank.
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import type { StudentQuizQuestion } from "@/types/quiz";

const make = (
  id: string,
  subject: "math" | "reading",
  question_text: string,
  choices: Record<string, unknown>[],
  passage: string | null = null
) =>
  ({
    id,
    node_id: "made-up",
    question_type: "multiple_choice",
    difficulty: "intermediate",
    difficulty_level: 3,
    answer_format: "multiple_choice",
    hint: null,
    image_url: null,
    image_alt: null,
    subject,
    topic_cluster: "",
    display_order: 0,
    passage_intro: null,
    passage,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    figure_svg: null,
    question_text,
    answer_choices: choices.map((c, i) => ({
      id: `${id}-${i}`,
      question_id: id,
      letter: "ABCD"[i],
      choice_text: "",
      choice_table_data: null,
      ...c,
    })),
  }) as unknown as StudentQuizQuestion;

const words = (...t: string[]) => t.map((choice_text) => ({ choice_text }));
const table = (rows: string[][]) => ({
  choice_table_data: { header_row: ["$x$", "$y$"], rows },
});
const line = (m: number, b: number) => ({
  choice_figure_spec: {
    version: FIGURE_SPEC_VERSION,
    labels: [],
    marks: [],
    type: "plane",
    parts: [
      { kind: "point", id: "P", x: 0, y: b },
      { kind: "point", id: "Q", x: 1, y: m + b },
      { kind: "line", id: "PQ", from: "P", to: "Q" },
    ],
    frame: { x: [-5, 5], y: [-5, 5], step: 1 },
  } as FigureSpec,
});

const MOTHS =
  "For years, gardeners in the valley believed that the pale moths visiting their night-blooming tobacco came only for the scent. Ines Okoro doubted it. She covered half of the flowers with fine dark cloth that let the scent through but hid the petals from view. The moths circled the covered plants, sometimes for minutes, yet they landed on the uncovered ones almost four times as often. Okoro does not claim that scent is unimportant: without it, she notes, the moths never came near the garden at all.";

export const QUESTIONS: Record<string, StudentQuizQuestion> = {
  math: make(
    "math",
    "math",
    "A climbing gym charges $\\$20$ to join and $\\$5$ for each visit. Which equation gives the total cost $y$, in dollars, of $x$ visits?",
    words("$y = 20x + 5$", "$y = 5x + 20$", "$y = 5x - 20$", "$y = 25x$")
  ),
  read: make(
    "read",
    "reading",
    "Which choice best states the main idea of the text?",
    words(
      "Okoro showed that scent plays no part in bringing moths to a garden at night, which overturned what the valley's gardeners had believed about their tobacco plants for many years.",
      "Okoro found that moths need scent to come near the flowers but rely largely on sight to choose where to land, so the gardeners' older explanation was only part of the story.",
      "Okoro covered the flowers with dark cloth to protect them from moths, and she learned that the plants she had covered went on to bloom for longer than the plants she had not.",
      "Okoro agreed with the gardeners that moths visit for the scent alone, and she measured how many minutes they would circle a plant before they gave up and flew somewhere else."
    ),
    MOTHS
  ),
  word: make(
    "word",
    "reading",
    "Which choice completes the text with the most logical and precise word?",
    words("fragile", "deliberate", "accidental", "borrowed"),
    "The gaps between the stones of the old wall look like the work of a careless builder, but they are ______: rain runs through them, and so the wall has never once been pushed over by the water behind it."
  ),
  table: make("table", "math", "Which table shows a line with a slope of $2$?", [
    table([["0", "1"], ["1", "2"], ["2", "4"]]),
    table([["0", "1"], ["1", "3"], ["2", "5"]]),
    table([["0", "2"], ["1", "2"], ["2", "2"]]),
    table([["0", "4"], ["1", "2"], ["2", "0"]]),
  ]),
  graph: make("graph", "math", "Which graph shows $y = 2x - 1$?", [
    line(-2, -1),
    line(2, -1),
    line(1, 2),
    line(0.5, -1),
  ]),
};

// Made-up mistakes for the sample tutor portal (sample.ts), written for it and not from the bank: the
// repository is public. The first math one has a graph and the reading ones a passage, so the session
// screen shows both of the quiz's panes.
import type { RealSitting, Sample } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { StructuredExplanationInput } from "@/lib/explanations/schema";
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";
import { curve } from "@/lib/generator/math/core/figures";

const frame = { x: [-4, 8] as [number, number], y: [-4, 8] as [number, number], step: 2 };
const parabola: FigureSpec = {
  version: FIGURE_SPEC_VERSION,
  type: "plane",
  frame: { ...frame, xLabel: "x", yLabel: "y" },
  parts: [curve("g", "y=(x-2)^2-3", (x) => (x - 2) ** 2 - 3, frame)],
  labels: [],
  marks: [],
};

interface Missed {
  skill: string;
  day: number;
  /** Missed on the full-length exam: its module and its number there. */
  exam?: { module: 1 | 2; number: number };
  picked: number;
  sample: Sample;
}

const parts = (p: StructuredExplanationInput) => ({ explanation_parts: p });

export const MISSED: readonly Missed[] = [
  {
    skill: "Quadratic graphs",
    day: 57,
    picked: 0,
    sample: {
      prompt:
        "The graph of the quadratic function \\(g\\) is shown in the xy-plane. If \\(h(x) = g(x) + 5\\), what is the minimum value of \\(h\\)?",
      choices: ["\\(-8\\)", "\\(-3\\)", "\\(2\\)", "\\(7\\)"],
      answer: 2,
      why: "The lowest point of g is (2, −3). Adding 5 moves every point up 5, so the minimum of h is −3 + 5 = 2.",
      more: parts({
        v: 1,
        short:
          "Adding 5 lifts the whole graph by 5, so the lowest value goes from \\(-3\\) to \\(2\\).",
        steps: [
          {
            title: "Read the lowest point",
            text: "The vertex of the graph is at (2, −3), so the smallest value of g is −3.",
          },
          {
            title: "Move it up",
            text: "The +5 is outside the function, so it changes the height, not the side.",
            math: "-3 + 5 = 2",
          },
        ],
        wrong: {
          A: "Moves the graph down 5",
          B: "The minimum of g, not of h",
          D: "Adds 5 to the 2 in the x place",
        },
      }),
      figure: {
        id: "parabola",
        subject: "math",
        figure_kind: null,
        figure_table_data: null,
        figure_chart_data: null,
        figure_geometry_data: null,
        figure_svg: null,
        figure_spec: parabola,
        image_url: null,
        image_alt: null,
        answer_choices: [],
      } as Sample["figure"],
    },
  },
  {
    skill: "Quadratic graphs",
    day: 55,
    picked: 1,
    sample: {
      prompt:
        "The function \\(f(x) = -2(x - 3)^2 + 11\\) gives the height of a drone, in feet, \\(x\\) seconds after launch. What is the greatest height the drone reaches, in feet?",
      choices: ["3", "9", "11", "22"],
      answer: 2,
      why: "In vertex form the greatest value is the number added at the end, 11, reached when x is 3.",
    },
  },
  {
    skill: "Quadratic graphs",
    day: 57,
    exam: { module: 2, number: 22 },
    picked: 3,
    sample: {
      prompt:
        "The graph of \\(y = x^2 - 6x + k\\) touches the x-axis at exactly one point. What is the value of \\(k\\)?",
      choices: ["3", "6", "9", "36"],
      answer: 2,
      why: "One point means the discriminant is zero: 36 − 4k = 0, so k = 9.",
    },
  },
  {
    skill: "Quadratic graphs",
    day: 49,
    picked: 0,
    sample: {
      prompt:
        "Which equation shows the x-intercepts of the graph of \\(y = x^2 - 2x - 15\\) as constants?",
      choices: [
        "\\(y = (x - 1)^2 - 16\\)",
        "\\(y = (x - 5)(x + 3)\\)",
        "\\(y = x(x - 2) - 15\\)",
        "\\(y = (x + 5)(x - 3)\\)",
      ],
      answer: 1,
      why: "Factored form shows the intercepts, 5 and −3.",
    },
  },
  {
    skill: "Percentages",
    day: 58,
    picked: 1,
    sample: {
      prompt:
        "The price of a bike was raised by 20 percent and then lowered by 20 percent. The final price is what percent of the original price?",
      choices: ["80", "100", "96", "104"],
      answer: 2,
      why: "Start at 100. Up 20 percent is 120, and down 20 percent of 120 is 96.",
    },
  },
  {
    skill: "Percentages",
    day: 57,
    exam: { module: 2, number: 14 },
    picked: 0,
    sample: {
      prompt:
        "A town's population grew from 12,000 to 13,500 in one year. By what percent did it grow?",
      choices: ["11.1", "12.5", "15", "88.9"],
      answer: 1,
      why: "The change is 1,500, and 1,500 over the starting 12,000 is 0.125.",
    },
  },
  {
    skill: "Percentages",
    day: 53,
    picked: 3,
    sample: {
      prompt: "If 35 percent of \\(n\\) is 84, what is 60 percent of \\(n\\)?",
      choices: ["109", "140", "144", "240"],
      answer: 2,
      why: "n is 84 over 0.35, which is 240, and 60 percent of 240 is 144.",
    },
  },
  {
    skill: "Boundaries: sentences",
    day: 58,
    picked: 0,
    sample: {
      above: {
        passage:
          "Coral reefs cover less than one percent of the ocean floor, yet they shelter about a quarter of all known marine ______ biologist Nadia Okoro has spent a decade mapping the reefs off Kenya's coast, where new species still turn up each year.",
      },
      prompt:
        "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: ["species, marine", "species. Marine", "species marine", "species, and, marine"],
      answer: 1,
      why: "A full sentence stands on each side of the blank, so a period separates them.",
    },
  },
  {
    skill: "Boundaries: sentences",
    day: 57,
    exam: { module: 2, number: 19 },
    picked: 2,
    sample: {
      above: {
        passage:
          "The first telephone exchange in the city opened in 1881 with only fourteen ______ by the end of the decade, more than two thousand households were connected.",
      },
      prompt:
        "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: ["subscribers;", "subscribers,", "subscribers", "subscribers and,"],
      answer: 0,
      why: "Each side can stand alone, so a semicolon joins them.",
    },
  },
  {
    skill: "Boundaries: sentences",
    day: 50,
    picked: 1,
    sample: {
      above: {
        passage:
          "Violinist Teo Marin rarely practices for more than two ______ he prefers short sessions, each with a single goal.",
      },
      prompt:
        "Which choice completes the text so that it conforms to the conventions of Standard English?",
      choices: ["hours:", "hours,", "hours", "hours he says"],
      answer: 0,
      why: "The second sentence explains the first, and a colon can introduce it.",
    },
  },
  {
    skill: "Inferences: research findings",
    day: 57,
    picked: 3,
    sample: {
      above: {
        passage:
          "Ecologists tracked two groups of alpine bees through a summer of unusual heat. Bees nesting above 2,500 meters visited as many flowers as in cooler years. Bees nesting below that height visited about half as many, although flowers there were just as plentiful. The researchers therefore suggest that ______",
      },
      prompt: "Which choice most logically completes the text?",
      choices: [
        "flowers above 2,500 meters open earlier in the year.",
        "heat, rather than a shortage of flowers, kept the lower bees from foraging.",
        "alpine bees prefer flowers that grow in cooler places.",
        "bees above 2,500 meters are larger than bees below it.",
      ],
      answer: 1,
      why: "Flowers were just as plentiful lower down, so a shortage can't explain the drop. The heat can.",
    },
  },
  {
    skill: "Transitions: contrast",
    day: 51,
    picked: 0,
    sample: {
      above: {
        passage:
          "Early reviewers called the novel slow and overlong. ______ it has never gone out of print, and readers still list it among their favorites.",
      },
      prompt: "Which choice completes the text with the most logical transition?",
      choices: ["Similarly,", "Even so,", "For instance,", "As a result,"],
      answer: 1,
      why: "The second sentence goes against the first, so the transition must show a contrast.",
    },
  },
  {
    skill: "Systems of linear equations",
    day: 48,
    picked: 2,
    sample: {
      prompt: "In the system \\(3x + 2y = 16\\) and \\(x - y = 2\\), what is the value of \\(x\\)?",
      choices: ["2", "4", "5", "6"],
      answer: 1,
      why: "Put x − 2 in for y: 5x − 4 = 16, so x = 4.",
    },
  },
];

const NAME = { trial: "Time trial", daily: "Daily 10", skill: "Skill set" } as const;

/** What a student got right, only counted: enough for the week's total and what is improving. */
const EASY: Sample = { prompt: "What is 2 + 2?", choices: ["3", "4"], answer: 1, why: "4." };

/** Questions answered in the last seven days, as the roster says (sample.ts). */
export const WEEK = 164;

/** What they missed on their last full-length exam. */
export const sampleExam = (days: number): RealSitting[] => [
  {
    id: "exam-5",
    day: days - 3,
    mode: "exam",
    name: "Full-length exam 5",
    at: 0,
    asked: MISSED.flatMap((m, i) =>
      m.exam
        ? [
            {
              id: `m-exam-${i}`,
              questionId: `q-exam-${i}`,
              place: m.exam,
              right: false,
              seconds: 88,
              picked: m.picked,
              sample: m.sample,
              bookmarked: false,
              flagged: false,
              skill: m.skill,
            },
          ]
        : []
    ),
  } as RealSitting,
];

export function sampleSittings(days: number): RealSitting[] {
  const shift = days - 60;
  const by = new Map<number, Missed[]>();
  for (const m of MISSED.filter((x) => !x.exam))
    by.set(m.day + shift, [...(by.get(m.day + shift) ?? []), m]);
  const right = (skill: string, n: number, of: number, id: string) =>
    Array.from({ length: of }, (_, i) => ({
      id: `r-${id}-${i}`,
      right: i < n,
      seconds: 58,
      picked: i < n ? 1 : 0,
      sample: EASY,
      bookmarked: false,
      flagged: false,
      skill,
    }));
  const missed = [...by.entries()].map(([day, list]) => {
    const mode = (["daily", "trial", "skill"] as const)[day % 3];
    return {
      id: `s-${day}`,
      day,
      mode,
      name: NAME[mode],
      at: 1000,
      // each miss after a few they got right, so it has its own place in the set
      asked: list.flatMap((m, i) => [
        ...right(
          "Linear functions",
          2 + ((day * 3 + i) % 5),
          2 + ((day * 3 + i) % 5),
          `${day}-${i}`
        ),
        {
          id: `m-${day}-${i}`,
          questionId: `q-${day}-${i}`,
          right: false,
          seconds: 74,
          picked: m.picked,
          sample: m.sample,
          bookmarked: false,
          flagged: false,
          skill: m.skill,
        },
      ]),
    };
  });
  const practice = (skill: string, n: number, of: number, ago: number) => ({
    id: `p-${ago}`,
    day: days - ago,
    mode: "endless" as const,
    name: "Endless mode",
    at: 1010,
    asked: right(skill, n, of, `p${ago}`),
  });
  const set = [
    practice("Transitions: contrast", 10, 12, 1),
    practice("Verb tense", 30, 34, 3),
    practice("Probability", 21, 26, 5),
    practice("Transitions: contrast", 7, 12, 24),
  ];
  const sofar = [...missed, ...set]
    .filter((x) => x.day >= days - 6)
    .reduce((n, x) => n + x.asked.length, 0);
  const left = Math.max(0, WEEK - sofar);
  return [...missed, ...set, practice("Linear functions", Math.round(left * 0.8), left, 2)].sort(
    (a, b) => b.day - a.day
  ) as RealSitting[];
}

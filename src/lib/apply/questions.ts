// The questions an applicant teaches on video, six for each subject, made up for this page alone: the people, places and
// numbers are invented. None is from the question bank, from a real test, or taken after one of theirs: this repository is
// public. They have the shape the quiz itself draws. Read on the server, and one at a time leaves it (files.ts). The right
// answer is not written anywhere.
import { curve, plane } from "@/lib/generator/math/core/figures";
import type { StudentQuizQuestion } from "@/types/quiz";
import type { Subject } from "./rules";

export type Shown = StudentQuizQuestion;

function question(
  id: string,
  subject: Subject,
  question_text: string,
  choices: readonly string[],
  extra: Partial<StudentQuizQuestion> = {}
): StudentQuizQuestion {
  return {
    id,
    node_id: null,
    question_text,
    question_type: "multiple_choice",
    difficulty: "advanced",
    difficulty_level: 5,
    answer_format: "multiple_choice",
    hint: null,
    image_url: null,
    image_alt: null,
    subject,
    topic_cluster: "Made up",
    display_order: 0,
    passage_intro: null,
    passage: null,
    passage_a: null,
    passage_b: null,
    figure_kind: null,
    figure_table_data: null,
    figure_chart_data: null,
    figure_geometry_data: null,
    answer_choices: choices.map((choice_text, i) => ({
      id: `${id}-${"ABCD"[i]}`,
      question_id: id,
      letter: "ABCD"[i] as "A" | "B" | "C" | "D",
      choice_text,
      choice_table_data: null,
    })),
    ...extra,
  };
}

/** A reading question with its bar chart. */
function reading(
  id: string,
  text: string,
  chart: { title: string; label: string; most: number; step: number; bars: [string, number][] },
  ask: string,
  choices: readonly string[]
) {
  return question(id, "reading", `${text}\n\n${ask}`, choices, {
    figure_kind: "chart",
    figure_chart_data: {
      kind: "bar_chart",
      title: chart.title,
      x_axis: {
        label: "",
        min: null,
        max: null,
        tick_step: null,
        categories: chart.bars.map(([b]) => b),
      },
      y_axis: {
        label: chart.label,
        min: 0,
        max: chart.most,
        tick_step: chart.step,
        categories: null,
      },
      series: [
        {
          kind: "bar",
          label: null,
          bars: chart.bars.map(([category, value]) => ({ category, value })),
        },
      ],
      show_grid: true,
      confidence: 1,
      extracted_by: "",
      extracted_at: "",
      extractor_note: null,
    },
  });
}

const frame = { x: [-3, 7] as [number, number], y: [-4, 6] as [number, number], step: 1 };

export const QUESTIONS: readonly StudentQuizQuestion[] = [
  reading(
    "beads",
    "Archaeologist Irsa Dahl studied glass beads unearthed at Tolvane, an inland village with no known furnace. Boron enters glass with the plant ash used to make it, and ash from different regions carries different amounts. Comparing the beads with glass from three known workshops, Dahl concluded that they were made near Tolvane, from local plants, and not brought there by traders.",
    {
      title: "Average boron in glass",
      label: "Parts per million",
      most: 160,
      step: 40,
      bars: [
        ["Tolvane beads", 148],
        ["Hill workshop", 117],
        ["River workshop", 91],
        ["Coast workshop", 62],
      ],
    },
    "Which finding, if true, would most directly support Dahl's conclusion?",
    [
      "Glass from the hill workshop resembles the Tolvane beads more closely than glass from the coast workshop does.",
      "Ash from plants that grow around Tolvane yields glass with about 150 parts per million of boron.",
      "Glass from each of the three workshops varied little in boron over the centuries.",
      "Beads from the coast workshop have been found even farther inland than Tolvane.",
    ]
  ),
  reading(
    "nights",
    "Botanist Teo Marchetti warmed plots of the alpine herb silver arrel only by day, only by night, or around the clock, and recorded how much later each plot flowered than an unheated one. He concluded that warm nights delay flowering because the plants burn, in the dark, the sugar they would otherwise save for their buds.",
    {
      title: "Delay in flowering",
      label: "Days",
      most: 8,
      step: 2,
      bars: [
        ["Warm days", 1.2],
        ["Warm nights", 6.8],
        ["Warm all day and night", 7.1],
      ],
    },
    "Which finding, if true, would most directly support Marchetti's conclusion?",
    [
      "Plots warmed around the clock received twice as much heat in total as plots warmed only at night.",
      "Silver arrel growing at lower elevations, where nights are warmer, produces larger flowers.",
      "Plants warmed at night but given extra sugar flowered at nearly the same time as unheated plants.",
      "Plots warmed only by day held slightly less water in their soil than the unheated plot did.",
    ]
  ),
  reading(
    "sand",
    "Lake Orrin lies just behind a sea beach, and its floor of dark mud is crossed by layers of sand. Geologist Noor Vestergaard sorted the layers by thickness and noted how many held the shells of sea animals. She concluded that the thickest layers were left by storm waves that broke over the beach, not by floods on the rivers that feed the lake.",
    {
      title: "Sand layers holding sea shells",
      label: "Percent",
      most: 100,
      step: 20,
      bars: [
        ["Thin layers", 8],
        ["Medium layers", 31],
        ["Thick layers", 84],
      ],
    },
    "Which finding, if true, would most directly support Vestergaard's conclusion?",
    [
      "The thin layers are far more numerous than the thick layers and are spread evenly through the mud.",
      "Floods on the rivers that feed the lake have grown more frequent over the past several centuries.",
      "The shells in the medium layers belong to more kinds of sea animals than those in the thick layers do.",
      "Grains in the thick layers match the beach's sand and differ from any sand the rivers carry.",
    ]
  ),
  reading(
    "primrose",
    "Ecologist Adaeze Lindqvist counted how many evening primroses set seed in gardens lit all night by white lamps, by red lamps or by none. She concluded that white light lowers the harvest because moths circle the lamps instead of visiting the flowers, and not because the light harms the plants.",
    {
      title: "Flowers that set seed",
      label: "Percent",
      most: 100,
      step: 20,
      bars: [
        ["No lamp", 71],
        ["Red lamp", 68],
        ["White lamp", 29],
      ],
    },
    "Which finding, if true, would most directly support Lindqvist's conclusion?",
    [
      "Primroses under white lamps opened slightly earlier in the evening than primroses under red lamps did.",
      "Moths were more numerous in gardens with primroses than in gardens where none grew.",
      "Flowers under white lamps that were pollinated by hand set seed about as often as flowers with no lamp.",
      "Red lamps and white lamps used about the same amount of electricity throughout the study.",
    ]
  ),
  reading(
    "bridge",
    "In 1750 a second bridge opened a mile downstream from Corrie Bridge, and the tolls collected at Corrie fell sharply. Historian Mirela Anand concluded that travelers had not stopped using Corrie Bridge. Its keeper, she argued, had begun to let the farmers who lived nearby cross for free.",
    {
      title: "Tolls collected at Corrie Bridge",
      label: "Silver coins a year",
      most: 1000,
      step: 200,
      bars: [
        ["1740s", 940],
        ["1750s", 410],
        ["1760s", 395],
      ],
    },
    "Which finding, if true, would most directly support Anand's conclusion?",
    [
      "The keeper's diary from the 1750s counts as many crossings a day as before, over half of them by farmers who paid nothing.",
      "Throughout the 1750s, the toll at the second bridge was slightly lower than the toll at Corrie Bridge.",
      "Farms near Corrie Bridge grew more grain in the 1760s than they had grown in the 1740s.",
      "Several other bridges in the region also collected less in tolls after 1750 than they had before.",
    ]
  ),
  reading(
    "lirrel",
    "Biologist Ji-ho Castellan recorded the songs of a small bird, the marsh lirrel, and found that birds living beside a busy road sang at a higher pitch than others. Castellan concluded that each bird raises its pitch when it hears noise, and not that birds with high voices are the ones that settle near roads.",
    {
      title: "Average pitch of song",
      label: "Kilohertz",
      most: 6,
      step: 1,
      bars: [
        ["Quiet valley", 3.1],
        ["Farmland", 3.4],
        ["Beside the road", 4.6],
      ],
    },
    "Which finding, if true, would most directly support Castellan's conclusion?",
    [
      "Birds beside the road sang more often in the early morning than birds in the quiet valley did.",
      "Birds that hatched beside the road were slightly smaller, on average, than birds from the quiet valley.",
      "Other kinds of birds living beside the road sang at an even higher pitch than the marsh lirrel did.",
      "Birds moved from the quiet valley to the road were singing at about 4.6 kilohertz within a week.",
    ]
  ),
  question(
    "least",
    "math",
    "The graph of the quadratic function $f$ is shown. The function $g$ is defined by $g(x) = f(x) + 3x$. What is the minimum value of $g$?",
    ["$-3$", "$\\frac{1}{2}$", "$\\frac{3}{4}$", "$3$"],
    {
      figure_spec: plane(
        { ...frame, xLabel: "x", yLabel: "y" },
        [
          curve("f", "y=(x-2)^2-3", (x) => (x - 2) ** 2 - 3, frame),
          { kind: "point", id: "V", x: 2, y: -3, on: ["f"] },
          { kind: "point", id: "P", x: 0, y: 1, on: ["f"] },
        ],
        [
          { text: "(2, −3)", on: "V" },
          { text: "(0, 1)", on: "P" },
        ]
      ),
    }
  ),
  question(
    "brine",
    "math",
    "An aquarium keeper mixes Solution A, which is 12% salt by volume, with Solution B, which is 30% salt by volume, to fill a 90-liter tank. The mixture in the full tank is 18% salt by volume. How many liters of Solution B did the keeper use?",
    ["15", "30", "45", "60"]
  ),
  question(
    "touch",
    "math",
    "In the $xy$-plane, the graphs of $y = 2x + k$ and $y = x^2 - 4x + 5$ meet at exactly one point, where $k$ is a constant. What is the value of $k$?",
    ["$-5$", "$-4$", "$4$", "$9$"]
  ),
  question(
    "sum",
    "math",
    "What is the positive solution to the equation $\\frac{1}{x - 2} + \\frac{1}{x + 2} = \\frac{3}{8}$?",
    ["$\\frac{2}{3}$", "$4$", "$6$", "$8$"]
  ),
  question(
    "cup",
    "math",
    "A paper cup has the shape of a right circular cone. It is 12 centimeters tall and holds $100\\pi$ cubic centimeters when it is full to the rim. What is the distance, in centimeters, from the tip of the cup to its rim, measured along its side?",
    ["$\\sqrt{119}$", "$13$", "$17$", "$5\\sqrt{13}$"]
  ),
  question(
    "halves",
    "math",
    "A sample has a mass of 640 milligrams and loses half of its mass every 6 hours. After how many hours will 12.5% of the original mass remain?",
    ["12", "18", "24", "48"]
  ),
];

// Practice questions made up for this mockup, with made-up people, places and numbers. None is from the question bank or
// taken after one of its questions: this repository is public. Read only on the server (question.ts).
export interface Question {
  id: string;
  text: string;
  chart: {
    title: string;
    unit: string;
    most: number;
    bars: readonly (readonly [string, number])[];
  };
  ask: string;
  choices: readonly string[];
}
export const QUESTIONS: readonly Question[] = [
  {
    id: "beads",
    text: "Archaeologist Irsa Dahl studied glass beads unearthed at Tolvane, an inland village with no known furnace. Boron enters glass with the plant ash used to make it, and ash from different regions carries different amounts. Comparing the beads with glass from three known workshops, Dahl concluded that they were made near Tolvane, from local plants, and not brought there by traders.",
    chart: {
      title: "Average boron in glass",
      unit: "parts per million",
      most: 160,
      bars: [
        ["Tolvane beads", 148],
        ["Hill workshop", 117],
        ["River workshop", 91],
        ["Coast workshop", 62],
      ],
    },
    ask: "Which finding, if true, would most directly support Dahl's conclusion?",
    choices: [
      "Glass from the hill workshop resembles the Tolvane beads more closely than glass from the coast workshop does.",
      "Ash from plants that grow around Tolvane yields glass with about 150 parts per million of boron.",
      "Glass from each of the three workshops varied little in boron over the centuries.",
      "Beads from the coast workshop have been found even farther inland than Tolvane.",
    ],
  },
  {
    id: "nights",
    text: "Botanist Teo Marchetti warmed plots of the alpine herb silver arrel only by day, only by night, or around the clock, and recorded how much later each plot flowered than an unheated one. He concluded that warm nights delay flowering because the plants burn, in the dark, the sugar they would otherwise save for their buds.",
    chart: {
      title: "Delay in flowering",
      unit: "days",
      most: 8,
      bars: [
        ["Warm days", 1.2],
        ["Warm nights", 6.8],
        ["Warm all day and night", 7.1],
      ],
    },
    ask: "Which finding, if true, would most directly support Marchetti's conclusion?",
    choices: [
      "Plots warmed around the clock received twice as much heat in total as plots warmed only at night.",
      "Silver arrel growing at lower elevations, where nights are warmer, produces larger flowers.",
      "Plants warmed at night but given extra sugar flowered at nearly the same time as unheated plants.",
      "Plots warmed only by day held slightly less water in their soil than the unheated plot did.",
    ],
  },
  {
    id: "sand",
    text: "Lake Orrin lies just behind a sea beach, and its floor of dark mud is crossed by layers of sand. Geologist Noor Vestergaard sorted the layers by thickness and noted how many held the shells of sea animals. She concluded that the thickest layers were left by storm waves that broke over the beach, not by floods on the rivers that feed the lake.",
    chart: {
      title: "Sand layers holding sea shells",
      unit: "percent",
      most: 100,
      bars: [
        ["Thin layers", 8],
        ["Medium layers", 31],
        ["Thick layers", 84],
      ],
    },
    ask: "Which finding, if true, would most directly support Vestergaard's conclusion?",
    choices: [
      "The thin layers are far more numerous than the thick layers and are spread evenly through the mud.",
      "Floods on the rivers that feed the lake have grown more frequent over the past several centuries.",
      "The shells in the medium layers belong to more kinds of sea animals than those in the thick layers do.",
      "Grains in the thick layers match the beach's sand and differ from any sand the rivers carry.",
    ],
  },
];

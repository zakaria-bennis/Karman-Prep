import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-text-structure-jobs",
    title: "Every sentence has a job",
    steps: [
      {
        do: "sort",
        say: "Do not ask what a sentence says. Ask what it **does**.",
        ask: "Is it a problem, or an answer to one?",
        bins: ["Problem", "Answer"],
        cards: [
          {
            text: "The town's only grocery store closed.",
            bin: 0,
            no: "Something is wrong, and no one has fixed it yet.",
          },
          {
            text: "Each family bought a small share of a new one.",
            bin: 1,
            no: "That is what they did about it.",
          },
          {
            text: "The nearest food was now an hour away.",
            bin: 0,
            no: "Something is wrong, and no one has fixed it yet.",
          },
          {
            text: "Together the families opened the new store.",
            bin: 1,
            no: "That is what they did about it.",
          },
        ],
        why: "Two words are enough for a label: problem, answer.",
      },
      {
        do: "build",
        say: "Labels in a row make the **structure**.",
        text: "The store closed. The families bought it together. Today it employs twelve people.",
        ask: "Put the jobs in the order of the text.",
        tiles: ["a problem", "a response", "a result", "a definition"],
        use: 3,
        no: "Go sentence by sentence: closed, bought, employs.",
        why: "A problem, a response, a result. That is the answer, before you see any choices.",
      },
      {
        do: "build",
        say: "Many texts go from a topic to **one study** and what it found.",
        text: "Many birds sing before sunrise. Ana Ruiz recorded robins in ten parks for a year. She found that robins near bright streetlights began to sing earlier.",
        ask: "Put the jobs in the order of the text.",
        tiles: ["a general fact", "a study", "a finding", "a recommendation"],
        use: 3,
        no: "Go sentence by sentence: many birds, Ruiz recorded, she found.",
        why: "A fact, a study, a finding. No one is told what to do.",
      },
    ],
  },
  {
    id: "rw-text-structure-check",
    title: "Label each sentence",
    steps: [
      {
        do: "choose",
        say: "Check a choice **part by part**, in order.",
        text: "Some critics call graphic novels a lesser form. Yet many handle war and grief with depth. And the pictures often add what words would miss.",
        options: [
          "It presents a view, then gives two points that support it.",
          "It presents a view, then gives two points against it.",
          "It gives two points, then presents a view.",
        ],
        right: 1,
        no: [
          "The first half fits. But after yet, both points go against the critics.",
          null,
          "The right jobs in the wrong order. The view comes first.",
        ],
        why: "The critics' view, then yet, then two answers to it.",
      },
      {
        do: "sort",
        say: "Watch the **verb**. Some are too strong for a calm text.",
        ask: "A text explains how bees find their way home. Could it do this?",
        bins: ["Yes", "Too strong"],
        cards: [
          { text: "describes", bin: 0, no: "Describing is just what a calm text does." },
          { text: "criticizes", bin: 1, no: "It finds no fault with anyone." },
          { text: "explains", bin: 0, no: "It says how something works." },
          { text: "disproves", bin: 1, no: "It argues against no one." },
        ],
        why: "Criticizes and disproves need a fight. This text has none.",
      },
    ],
  },
];

export default parts;

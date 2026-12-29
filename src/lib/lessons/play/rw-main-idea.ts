import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-main-idea-holds",
    title: "The main idea is what every sentence supports",
    steps: [
      {
        do: "tap",
        say: "One sentence makes the point. The others **support** it.",
        ask: "Tap the one that makes the point.",
        text: "Most people picture a desert as empty. / {But after one heavy rain, a desert can burst into life.} / Seeds that waited for years sprout in days. / Soon bees arrive to feed on the flowers.",
        no: "Do the other sentences explain that one? They have to.",
        why: "The seeds and the bees are proof of it. And look where it stands: right after a but.",
      },
      {
        do: "sort",
        say: "The idea **before** a but is often there only to be answered.",
        text: "Most people picture a desert as empty. But after one heavy rain, a desert can burst into life. Seeds sprout in days, and bees arrive to feed.",
        ask: "Is this the main idea of the text, or not?",
        bins: ["Main idea", "Not"],
        cards: [
          {
            text: "Deserts are empty places.",
            bin: 1,
            no: "That is what most people picture. The text answers it.",
          },
          {
            text: "Bees feed on desert flowers.",
            bin: 1,
            no: "True, but only one sentence is about bees.",
          },
          {
            text: "A desert can come alive after rain.",
            bin: 0,
            no: "Every other sentence helps to show this.",
          },
          {
            text: "Rain is good for all living things.",
            bin: 1,
            no: "All living things? The text is only about deserts.",
          },
        ],
        why: "Not the old view, not one detail, and not a claim about everything.",
      },
    ],
  },
  {
    id: "rw-main-idea-say",
    title: "Say the point first",
    steps: [
      {
        do: "choose",
        say: "Before the choices, say the point **in your own words**.",
        text: "Mara's hands shook and her first notes came out too soft. Then she heard her grandmother humming in the front row, and her playing grew steady and full.",
        ask: "What happened here?",
        options: [
          "A girl practiced the piano a lot",
          "Hearing her grandmother calmed her down",
          "Playing on a stage is hard for everyone",
        ],
        right: 1,
        no: [
          "The text here never talks about practice.",
          null,
          "Everyone? The text is about Mara.",
        ],
        why: "Shaking, then the humming, then steady. That covers all of it.",
      },
      {
        do: "tap",
        say: "Then check every word of the choice. **One wrong word** sinks it.",
        ask: "Tap the part that goes too far.",
        text: "Hearing / her grandmother / helps Mara / play better / {than anyone else}.",
        no: "Which part does the text never say?",
        why: "Her playing grew steady. No one said it was the best of all.",
      },
    ],
  },
];

export default parts;

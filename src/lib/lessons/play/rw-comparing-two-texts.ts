import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-comparing-two-texts-line",
    title: "One line for each text",
    steps: [
      {
        do: "choose",
        say: "Sum up each text **in one line** before you compare.",
        text: "**Text 2:** Letting visitors take photos can bring in new people. But they spend less time looking at the art, and they remember less of it.",
        options: [
          "Photos are good for museums",
          "Photos bring people in, but at a cost",
          "Photos should be banned",
        ],
        right: 1,
        no: [
          "That is only the first sentence. Then comes a but.",
          null,
          "The author names a cost, but never asks for a ban.",
        ],
        why: "Both halves fit in one short line.",
      },
      {
        do: "sort",
        say: "Text 1 only praises photos. Text 2 says they bring people in, but at a cost.",
        ask: "Would both authors agree, or only one?",
        bins: ["Both", "Only one"],
        cards: [
          {
            text: "Photos can bring in new visitors.",
            bin: 0,
            no: "Text 1 praises them for it, and Text 2 admits it.",
          },
          {
            text: "People remember less after taking photos.",
            bin: 1,
            no: "Only Text 2 talks about memory.",
          },
          {
            text: "Museums can gain something from photos.",
            bin: 0,
            no: "New visitors: both texts say so.",
          },
          { text: "Photos have a cost.", bin: 1, no: "Text 1 names no cost at all." },
        ],
        why: "What both accept is usually something **small**.",
      },
    ],
  },
  {
    id: "rw-comparing-two-texts-split",
    title: "Sum up, then compare",
    steps: [
      {
        do: "choose",
        say: "When they differ, find the **exact point** where they split.",
        text: "**Text 1:** An asteroid killed the dinosaurs. **Text 2:** An asteroid struck, but volcanoes had already weakened them.",
        ask: "Where do they split?",
        options: [
          "Whether an asteroid struck",
          "Whether the asteroid was the whole story",
          "Whether the dinosaurs died out",
        ],
        right: 1,
        no: ["Both say that it struck.", null, "Both say that they died out."],
        why: "Both have the asteroid. Text 2 adds the volcanoes, and that is the split.",
      },
      {
        do: "sort",
        say: "Check **who** said what. Swapped authors are a favorite trap.",
        ask: "Which text says it?",
        bins: ["Text 1", "Text 2"],
        cards: [
          { text: "The asteroid was the cause.", bin: 0, no: "Text 1 names only the asteroid." },
          { text: "Volcanoes did damage first.", bin: 1, no: "Only Text 2 has volcanoes." },
          {
            text: "They were in trouble before it struck.",
            bin: 1,
            no: "Already weakened: that is Text 2.",
          },
        ],
        why: "A choice can have both ideas right and the names the wrong way around.",
      },
    ],
  },
];

export default parts;

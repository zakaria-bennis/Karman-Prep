import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-evidence-from-a-text-parts",
    title: "Split the claim",
    steps: [
      {
        do: "choose",
        say: "A claim often says **two things**. The quotation has to prove both.",
        text: "Ines misses her old home even as she begins to enjoy her new one.",
        ask: "Which two things?",
        options: [
          "She misses home, and she likes the new place",
          "She moved, and she is unhappy",
          "She likes her old home and her family",
        ],
        right: 0,
        no: [
          null,
          "She begins to enjoy the new one. That is not unhappy.",
          "Her family is not in the claim.",
        ],
        why: "Misses the old. Enjoys the new. Half of it is not enough.",
      },
      {
        do: "sort",
        say: "Test each quotation against **both parts**.",
        ask: "Does it prove both, or only one?",
        bins: ["Both", "Only one"],
        cards: [
          {
            text: "She laughed with her new friends, then went home and reread her grandmother's letters.",
            bin: 0,
            no: "New friends: she enjoys it. Old letters: she misses home.",
          },
          {
            text: "She loved the bright stalls of the new market.",
            bin: 1,
            no: "She enjoys the new city. Where is the old home?",
          },
          {
            text: "Each night she dreamed of the old street.",
            bin: 1,
            no: "She misses home. Where is the new city?",
          },
        ],
        why: "The one with laughing and letters proves both at once.",
      },
    ],
  },
  {
    id: "rw-evidence-from-a-text-who",
    title: "Right person, right feeling",
    steps: [
      {
        do: "choose",
        say: "Check **who** feels it.",
        text: "The claim: the captain is proud of her ship, and afraid for it.",
        ask: "Which quotation proves it?",
        options: [
          '"The best ship on the river," said the captain, and she checked the ropes a third time.',
          "The sailors were proud to serve on the finest ship on the river.",
          "The captain tied up the ship and went to sleep.",
        ],
        right: 0,
        no: [
          null,
          "The sailors are proud. The claim is about the captain.",
          "She is there, but she is neither proud nor afraid.",
        ],
        why: "The best ship: proud. Checking the ropes a third time: afraid.",
      },
      {
        do: "tap",
        say: "A quotation can show a feeling **without naming it**.",
        ask: "Tap the part that shows she is afraid.",
        text: '"The best ship on the river," / said the captain, / {and she checked the ropes a third time.}',
        no: "Which part does a worried person do?",
        why: "No one checks the ropes three times without a reason.",
      },
    ],
  },
];

export default parts;

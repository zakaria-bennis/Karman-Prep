// Grammar 1: Periods, semicolons and question marks.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g1-two",
    title: "A period or a semicolon goes between two full sentences",
    steps: [
      {
        do: "sort",
        say: "A **full sentence** can stand alone.",
        ask: "Which of these can?",
        bins: ["Stands alone", "Does not"],
        cards: [
          {
            text: "The tide went out",
            bin: 0,
            no: "It has a subject, the tide, and a verb, went. Nothing is missing.",
          },
          {
            text: "Because the tide went out",
            bin: 1,
            no: "Because the tide went out... what happened? It leaves you waiting.",
          },
          {
            text: "Crabs hid under the rocks",
            bin: 0,
            no: "Crabs is the subject and hid is the verb. It stands alone.",
          },
          {
            text: "Hiding under the rocks",
            bin: 1,
            no: "Who was hiding? With no subject, it cannot stand alone.",
          },
          {
            text: "They waited for the water",
            bin: 0,
            no: "They is the subject and waited is the verb. Short is fine.",
          },
        ],
        why: "A full sentence has a subject and a verb, and it leaves nothing hanging.",
      },
      {
        do: "place",
        say: "Two full sentences need a **strong mark** between them.",
        ask: "Drag the semicolon to the spot where one ends and the next begins.",
        mark: ";",
        text: "The tide uncovered the rocks^ tiny crabs ran for shade.",
        no: "Read each side of that cut by itself. One of them cannot stand alone.",
        why: "The tide uncovered the rocks. Tiny crabs ran for shade. Each side stands alone.",
      },
      {
        do: "fill",
        say: "The second sentence can open with a **phrase**.",
        text: "The lamp was made in 1890[] with its brass base, it weighs nine pounds.",
        tiles: [",", ";", ""],
        right: 1,
        no: [
          "Two full sentences meet here. A comma alone cannot join them.",
          null,
          "Two full sentences meet here. Something has to stand between them.",
        ],
        why: "With its brass base belongs to it weighs nine pounds. The first sentence ends at 1890.",
      },
    ],
  },
  {
    id: "g1-same",
    title: "A period and a semicolon do the same job",
    steps: [
      {
        do: "fill",
        say: "A period is a strong mark too. It **does the same job**.",
        ask: "Try them both.",
        text: "Owls hunt at night[] mice stay hidden.",
        tiles: [".", ";", ","],
        right: [0, 1],
        more: "That works. Now try the other one.",
        no: [null, null, "A comma is too weak between two full sentences."],
        why: "Both are right, every time. So no question can ask you to pick one over the other.",
      },
      {
        do: "choose",
        say: "When two choices differ only by a period and a semicolon, **both are wrong**.",
        ask: "Cross them out in your head. Which one is left, and fits?",
        text: "After a week of hard ______ lake was safe to skate on.",
        options: ["frost. The", "frost; the", "frost, the", "frost the"],
        right: 2,
        no: [
          "The semicolon choice does the same job, so neither can be the one right answer.",
          "The period choice does the same job, so neither can be the one right answer.",
          null,
          "The opening part needs a comma after it.",
        ],
        why: "After a week of hard frost cannot stand alone, so a period or a semicolon was never going to work.",
      },
    ],
  },
  {
    id: "g1-however",
    title: "However and therefore need a strong mark before them",
    steps: [
      {
        do: "sort",
        say: "A few short words can join two sentences with a comma. Most cannot.",
        ask: "Which ones join?",
        bins: ["Joins", "Does not join"],
        cards: [
          { text: "and", bin: 0, no: "A comma plus and joins two sentences." },
          {
            text: "however",
            bin: 1,
            no: "However adds a turn. It does not join.",
          },
          { text: "but", bin: 0, no: "A comma plus but joins two sentences." },
          {
            text: "therefore",
            bin: 1,
            no: "Therefore adds a result. It does not join.",
          },
          {
            text: "moreover",
            bin: 1,
            no: "Moreover adds one more point. It does not join.",
          },
          { text: "so", bin: 0, no: "A comma plus so joins two sentences." },
        ],
        why: "And, but and so join. However, therefore and moreover only add meaning.",
      },
      {
        do: "fill",
        say: "So **however** needs a strong mark before it.",
        text: "The bridge looked safe[] however, the guide took the long way.",
        tiles: [",", "", ";"],
        right: 2,
        no: [
          "Both sides stand alone, and however does not join them. A comma is too weak.",
          "Two full sentences with nothing between them run together.",
          null,
        ],
        why: "The semicolon ends the first sentence. However starts the second, with a comma after it.",
      },
      {
        do: "place",
        say: "Find where the new sentence starts.",
        ask: "Drag the semicolon in.",
        mark: ";",
        text: "The seeds were old^ therefore, the farmer planted twice as many.",
        no: "Therefore starts the second sentence. Read each side by itself.",
        why: "The seeds were old. Therefore, the farmer planted twice as many. Two full sentences.",
      },
    ],
  },
  {
    id: "g1-ask",
    title: "A question mark only when a question is asked",
    steps: [
      {
        do: "sort",
        say: "Some sentences only **talk about** a question.",
        ask: "Is each one asking, or telling?",
        bins: ["Asking", "Telling"],
        cards: [
          {
            text: "Where did the birds go",
            bin: 0,
            no: "It asks you something. It wants an answer.",
          },
          {
            text: "She wondered where the birds went",
            bin: 1,
            no: "It tells you what she wondered. It asks you nothing.",
          },
          { text: "Can crows count", bin: 0, no: "It asks you something. It wants an answer." },
          {
            text: "He asked me whether crows can count",
            bin: 1,
            no: "It tells you what he asked. It does not ask you.",
          },
        ],
        why: "If it wants an answer from you, it asks. If it reports a question, it tells.",
      },
      {
        do: "fill",
        say: "Telling ends with a period, even when there is a question inside.",
        text: "Scientists still wonder how whales find their way home[]",
        tiles: ["?", "."],
        right: 1,
        no: ["The main part is Scientists still wonder. That tells. It does not ask.", null],
        why: "The sentence tells you what scientists wonder, so it ends with a period.",
      },
    ],
  },
];

export default parts;

// Grammar 5: Extra information.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g5-out",
    title: "Take it out, and the sentence still works",
    steps: [
      {
        do: "tap",
        say: "Some parts of a sentence are **extra**.",
        ask: "Tap the part you can take out.",
        text: "My neighbor / {, a retired pilot,} / still wakes up at five.",
        then: "lift",
        no: "Without that part, the sentence falls apart.",
        why: "My neighbor still wakes up at five. It still works, so that part was extra.",
      },
      {
        do: "tap",
        say: "The commas go with it.",
        ask: "Take the extra part out of this one.",
        text: "The lighthouse / {, which was built from local stone,} / guides ships into the harbor.",
        then: "lift",
        no: "Without that part, the sentence falls apart.",
        why: "The lighthouse guides ships into the harbor. Nothing important is missing.",
      },
    ],
  },
  {
    id: "g5-commas",
    title: "Two commas, one on each side",
    steps: [
      {
        do: "place",
        say: "An extra part gets **a comma on each side**.",
        ask: "Drag in both commas.",
        mark: ",",
        text: "The violin^ a gift from her grandmother^ was older than the house.",
        no: "One comma goes where the extra part starts. The other goes where it ends.",
        why: "Lift out what is between them: The violin was older than the house.",
      },
      {
        do: "fill",
        say: "One comma is only half of the pair.",
        text: "Mount Erebus, a volcano in Antarctica[] is covered in ice.",
        tiles: ["", ",", ";"],
        right: 1,
        no: [
          "The extra part opened with a comma, so it has to close with one.",
          null,
          "Is covered in ice cannot stand alone, so a semicolon does not work.",
        ],
        why: "The first comma opened the extra part. This one closes it.",
      },
    ],
  },
  {
    id: "g5-dashes",
    title: "Two dashes do the same job",
    steps: [
      {
        do: "place",
        say: "Two **dashes** can hold the extra part too.",
        ask: "Drag in both.",
        mark: "\u2014",
        text: "The last bus^ the only one with heat^ left at nine.",
        no: "One dash goes where the extra part starts. The other goes where it ends.",
        why: "Lift out what is between them: The last bus left at nine.",
      },
      {
        do: "fill",
        say: "What opens with a dash closes with a dash.",
        text: "The chef's secret\u2014a pinch of coffee[] surprised everyone.",
        tiles: [",", "\u2014", ""],
        right: 1,
        no: [
          "It opened with a dash, so a comma cannot close it.",
          null,
          "The extra part is still open. Close it.",
        ],
        why: "The chef's secret surprised everyone. The two dashes hold the rest.",
      },
    ],
  },
  {
    id: "g5-parens",
    title: "Two parentheses, with no comma before them",
    steps: [
      {
        do: "fill",
        say: "**Parentheses** come in pairs as well.",
        text: "The river (the longest in the state[] floods every spring.",
        tiles: [",", "\u2014", ")"],
        right: 2,
        no: [
          "It opened with a parenthesis, so a comma cannot close it.",
          "It opened with a parenthesis, so a dash cannot close it.",
          null,
        ],
        why: "It opened with a parenthesis, so it closes with one.",
      },
      {
        do: "fill",
        say: "Parentheses already set the extra part aside, so no comma goes before them.",
        text: "The mayor[] (a former teacher) visits the school every month.",
        tiles: [",", ""],
        right: 1,
        no: ["The parentheses do that job already. The comma is one mark too many.", null],
        why: "No comma goes before an opening parenthesis.",
      },
    ],
  },
  {
    id: "g5-mix",
    title: "Never mix two kinds",
    steps: [
      {
        do: "choose",
        say: "Open and close with **the same mark**.",
        ask: "Which one is right?",
        options: [
          "The comet, a ball of ice and dust\u2014passed at dawn.",
          "The comet (a ball of ice and dust, passed at dawn.",
          "The comet\u2014a ball of ice and dust\u2014passed at dawn.",
        ],
        right: 2,
        no: [
          "It opens with a comma and closes with a dash.",
          "It opens with a parenthesis and closes with a comma.",
          null,
        ],
        why: "A dash opens it and a dash closes it. They match.",
      },
      {
        do: "fill",
        say: "Look back at the mark that **opened** it.",
        text: "The clock tower, silent for thirty years[] rang again on Friday.",
        tiles: ["\u2014", ")", ","],
        right: 2,
        no: [
          "It opened with a comma, so a dash cannot close it.",
          "It opened with a comma, so a parenthesis cannot close it.",
          null,
        ],
        why: "A comma opened it, so a comma closes it.",
      },
    ],
  },
  {
    id: "g5-word",
    title: "One extra word, like however, takes commas",
    steps: [
      {
        do: "place",
        say: "In the middle of one sentence, **however** is only an extra word.",
        ask: "Put a comma on each side of it.",
        mark: ",",
        text: "The second test^ however^ went perfectly.",
        no: "The commas go right before however and right after it.",
        why: "The second test went perfectly. It is one sentence, so commas are enough.",
      },
      {
        do: "fill",
        say: "First check: is it in the middle of a sentence, or between two?",
        text: "The first rocket exploded; the second[] however, reached the moon.",
        tiles: [";", ","],
        right: 1,
        no: [
          "The second cannot stand alone, so however is in the middle of a sentence here.",
          null,
        ],
        why: "The second reached the moon. However sits inside that sentence, between two commas.",
      },
    ],
  },
];

export default parts;

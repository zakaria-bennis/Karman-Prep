import type { Part } from "../steps";

// The founder's way (2026-12-25): a mark on both sides, where the transition stands, then the meaning.
const parts: Part[] = [
  {
    id: "rw-transition-placement-sides",
    title: "The two marks show the sentence",
    steps: [
      {
        do: "sort",
        say: "A transition such as **however** belongs to one sentence. The marks show which one.",
        ask: "Does however end a sentence or start the next one?",
        bins: ["Ends a sentence", "Starts the next"],
        cards: [
          { text: "late, however;", bin: 0, no: "The semicolon comes after however." },
          { text: "late; however,", bin: 1, no: "The semicolon comes before however." },
          { text: "late, however.", bin: 0, no: "The period comes after however." },
          { text: "late. However,", bin: 1, no: "The period comes before however." },
        ],
        why: "The semicolon or the period is where one sentence stops. However stands on one side of that mark.",
      },
      {
        do: "choose",
        say: "In choices like these, a transition needs a mark on both sides.",
        ask: "Which choice can you cross out at once?",
        options: ["late, however;", "late however,", "late; however,", "late, however,"],
        right: 1,
        no: [
          "A comma stands before however and a semicolon after.",
          null,
          "A semicolon stands before however and a comma after.",
          "A comma stands on each side of however.",
        ],
        why: "Late however, has no mark before however. One side is bare, so the choice is out.",
      },
    ],
  },
  {
    id: "rw-transition-placement-meaning",
    title: "The meaning decides",
    steps: [
      {
        do: "choose",
        say: "The transition ends a sentence? Move the transition to the front and read.",
        ask: "Does however fit the sentence about the riders?",
        text: "The trains were late. Riders did not complain, however; they filled every seat.",
        options: [
          "Yes: however, riders did not complain",
          "No: however fits the full seats better",
        ],
        right: 0,
        no: [null, "Full seats do not turn against riders who did not complain."],
        why: "Riders who do not complain turn against late trains. However belongs to that sentence.",
      },
      {
        do: "fill",
        say: "The transition starts a sentence? Read on.",
        text: "The garden is tiny[] the plants feed ten families.",
        tiles: [", however;", "; however,", ", however,"],
        right: 1,
        no: [
          "No sentence stands before the tiny garden, so however has nothing to turn against there.",
          null,
          "Take however out: two complete sentences are left with only a comma between them.",
        ],
        why: "So much food turns against so small a garden. However starts the second sentence.",
      },
    ],
  },
  {
    id: "rw-transition-placement-out",
    title: "Two commas: take the word out",
    steps: [
      {
        do: "tap",
        say: "With two commas, the transition is an extra.",
        ask: "Tap the part that can come out.",
        text: "Heavy rain / {, however,} / delayed the work.",
        then: "lift",
        no: "Read the sentence without that part. One complete sentence must be left.",
        why: "Heavy rain delayed the work. One complete sentence is left, so two commas are right.",
      },
      {
        do: "fill",
        say: "What follows the transition **cannot stand alone**? Then two commas.",
        text: "The lake rarely freezes[] since warm springs feed it all winter.",
        tiles: ["; however,", ", however;", ", however,"],
        right: 2,
        no: [
          "Since warm springs feed it all winter cannot stand alone after a semicolon.",
          "Since warm springs feed it all winter cannot stand alone after a semicolon.",
          null,
        ],
        why: "Take however out: The lake rarely freezes since warm springs feed it all winter. One sentence.",
      },
    ],
  },
  {
    id: "rw-transition-placement-although",
    title: "When though means although",
    steps: [
      {
        do: "choose",
        say: "Sometimes no mark comes right after **though**. Then **though** can mean **although**.",
        ask: "Which sentence uses though in that way?",
        options: [
          "The beetle finds water: though the ground is dry, the beetle drinks fog.",
          "The beetle finds water, though; the ground is dry.",
        ],
        right: 0,
        no: [null, "Marks stand on both sides of though here, so though is a transition."],
        why: "Although the ground is dry, the beetle drinks fog. A complete sentence follows the comma.",
      },
    ],
  },
];

export default parts;

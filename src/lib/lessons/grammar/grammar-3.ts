// Grammar 3: Commas after an opening clause.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g3-cannot",
    title: "A part that starts with although, because or when cannot stand alone",
    steps: [
      {
        do: "tap",
        say: "Some words make a sentence **wait for more**.",
        ask: "Tap the part that cannot stand alone.",
        text: "{Although the road was icy,} / the bus came on time.",
        no: "The bus came on time. That says something whole.",
        why: "Although the road was icy... and then what? It needs the other part.",
      },
      {
        do: "sort",
        say: "**Because, when, while, if** and **since** do the same thing.",
        ask: "Does it stand alone, or wait for more?",
        bins: ["Stands alone", "Waits"],
        cards: [
          {
            text: "When the lights came on",
            bin: 1,
            no: "When the lights came on... what happened?",
          },
          { text: "The lights came on", bin: 0, no: "Nothing is missing. It stands alone." },
          {
            text: "If the ice is thick enough",
            bin: 1,
            no: "If the ice is thick enough... then what?",
          },
          {
            text: "The cake was cooling by the window",
            bin: 0,
            no: "Nothing is missing. It stands alone.",
          },
          {
            text: "While the cake was cooling",
            bin: 1,
            no: "While the cake was cooling... what happened?",
          },
        ],
        why: "One small word at the front makes the difference.",
      },
      {
        do: "fill",
        say: "So a period or a semicolon never comes after it.",
        text: "Because the well was dry[] the village carried water from the river.",
        tiles: [";", ",", "."],
        right: 1,
        no: [
          "Because the well was dry cannot stand alone, so a semicolon does not work.",
          null,
          "Because the well was dry cannot stand alone, so it cannot end with a period.",
        ],
        why: "The first part waits for the second, so a comma is all they need.",
      },
    ],
  },
  {
    id: "g3-comma",
    title: "An opening clause takes a comma after it",
    steps: [
      {
        do: "place",
        say: "The comma goes where the opening part **ends**.",
        ask: "Drag it in.",
        mark: ",",
        text: "While the bread was in the oven^ the baker washed the bowls.",
        no: "Find where the main sentence begins. The comma goes just before it.",
        why: "The baker washed the bowls. That is where the main sentence begins.",
      },
      {
        do: "place",
        say: "Long or short, it works the same way.",
        ask: "Drag the comma in.",
        mark: ",",
        text: "Although most deserts are hot in the daytime^ their nights can be freezing.",
        no: "Find the words that could stand alone. The comma goes just before them.",
        why: "Their nights can be freezing. Everything before that is the opening part.",
      },
      {
        do: "fill",
        say: "Turn it around, and the opening part comes **last**.",
        text: "The game stopped[] because the lights went out.",
        tiles: [";", ""],
        right: 1,
        no: ["Because the lights went out cannot stand alone, so a semicolon does not work.", null],
        why: "Because leads straight on from the main sentence. Nothing goes between them.",
      },
    ],
  },
];

export default parts;

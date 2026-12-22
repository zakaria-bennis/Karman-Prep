import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-lists-and-series-semicolons",
    title: "Commas inside the items? Semicolons between them",
    steps: [
      {
        do: "choose",
        say: "Commas inside the items make a list hard to read.",
        text: "They visited Lyon, France, Turin, Italy, and Bern, Switzerland.",
        ask: "How many places did they visit?",
        options: ["Three", "Six"],
        right: 0,
        no: [null, "Lyon is in France, and Turin is in Italy. Each pair is one place."],
        why: "Three cities, each with its country. The commas make them look like six.",
      },
      {
        do: "place",
        say: "So a **semicolon** goes after each whole item.",
        ask: "Drag in both.",
        mark: ";",
        text: "They visited Lyon, France^ Turin, Italy^ and Bern, Switzerland.",
        no: "One whole item is a city with its country. The semicolon goes after the pair.",
        why: "Lyon, France; Turin, Italy; and Bern, Switzerland. Now it reads as three.",
      },
    ],
  },
];

export default parts;

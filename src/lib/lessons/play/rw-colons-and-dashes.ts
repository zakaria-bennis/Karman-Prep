import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-colons-and-dashes-names",
    title: "One name or phrase can follow a colon",
    steps: [
      {
        do: "fill",
        say: "A colon does not need a long list. **One** name or phrase is enough.",
        text: "The divers were looking for one object[] the ship's bell.",
        tiles: [";", ":", "."],
        right: 1,
        no: [
          "The ship's bell cannot stand alone, so a semicolon does not work.",
          null,
          "The ship's bell cannot stand alone, so a period leaves a piece of a sentence.",
        ],
        why: "A full sentence, a colon, and then the one object the sentence promised.",
      },
    ],
  },
  {
    id: "rw-colons-and-dashes-semicolons",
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
        why: "Lyon, France; Turin, Italy; and Bern, Switzerland. Now the list reads as three.",
      },
      {
        do: "fill",
        say: "Look for a mark already printed **between** two items, and use the same mark.",
        text: "The play has three roles: Ana, a baker[] Leo, her brother; and Sam, a thief.",
        tiles: [",", ":", ";"],
        right: 2,
        no: [
          "A semicolon stands between Leo and Sam, so a comma between Ana and Leo does not match.",
          "The colon has already opened the list. The next mark goes between two items.",
          null,
        ],
        why: "The semicolon after brother shows the pattern. Every pair of items gets the same mark.",
      },
      {
        do: "fill",
        say: "Now the gap is **inside** an item: a name and that person's job.",
        text: "The crew hired Rosa, a welder; Dev[] a painter; and Kim, a driver.",
        tiles: [";", ","],
        right: 1,
        no: ["Dev is the painter. A semicolon would split one person into two items.", null],
        why: "Rosa, a welder. Dev, a painter. Kim, a driver. Each item has the same shape.",
      },
    ],
  },
];

export default parts;

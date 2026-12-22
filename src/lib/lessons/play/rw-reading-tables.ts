import type { Figure } from "../figures";
import type { Part } from "../steps";

const visits: Figure = {
  kind: "data",
  chart: "table",
  head: ["Library", "2022", "2024"],
  rows: [
    ["Central", "41,000", "38,000"],
    ["Eastside", "12,000", "19,000"],
    ["Riverside", "9,000", "15,000"],
  ],
};

const parts: Part[] = [
  {
    id: "rw-reading-tables-claim",
    title: "Claim first, then the table",
    steps: [
      {
        do: "tap",
        say: "Do not start with the table. Start with **the claim**.",
        ask: "It has two parts. Tap the one about Central.",
        text: "From 2022 to 2024, / both smaller branches became busier, / {even though the Central library lost visitors.}",
        no: "Which piece names Central?",
        why: "Two things to prove: the small ones went up, and Central went down.",
      },
      {
        do: "choose",
        say: "Now find **only those numbers**.",
        ask: "What happened at Eastside?",
        figure: visits,
        options: [
          "It rose from 12,000 to 19,000",
          "It rose from 9,000 to 15,000",
          "It fell from 19,000 to 12,000",
        ],
        right: 0,
        no: [
          null,
          "That is the row for Riverside. Put a finger on the row.",
          "2022 comes first, so read it from left to right.",
        ],
        why: "The row says who, the column says when.",
      },
    ],
  },
  {
    id: "rw-reading-tables-prove",
    title: "True is not enough",
    steps: [
      {
        do: "sort",
        say: "Every one of these is **true**.",
        ask: "Does it help to prove that both small branches got busier?",
        bins: ["Helps", "Does not"],
        cards: [
          {
            text: "Riverside rose from 9,000 to 15,000.",
            bin: 0,
            no: "Riverside is a small branch, and it got busier.",
          },
          {
            text: "Central had the most visits in 2022.",
            bin: 1,
            no: "True, but it says nothing about getting busier.",
          },
          {
            text: "Eastside rose from 12,000 to 19,000.",
            bin: 0,
            no: "Eastside is a small branch, and it got busier.",
          },
          {
            text: "In 2024, Riverside had fewer visits than Eastside.",
            bin: 1,
            no: "True, but it compares the two. It does not show either one growing.",
          },
        ],
        why: "Ask of each fact: if this were all I knew, would it show the claim?",
      },
      {
        do: "choose",
        say: "The best choice proves **every part**.",
        ask: "Both small branches got busier, while Central lost visitors.",
        figure: visits,
        options: [
          "Eastside rose from 12,000 to 19,000.",
          "Eastside and Riverside both rose, while Central fell from 41,000 to 38,000.",
          "Central had more visits than the other two together.",
        ],
        right: 1,
        no: [
          "That is one small branch. Where are the other one and Central?",
          null,
          "True, but it shows no one gaining or losing.",
        ],
        why: "Both small ones and Central. Nothing in the claim is left out.",
      },
    ],
  },
];

export default parts;

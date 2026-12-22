import type { Figure } from "../figures";
import type { Part } from "../steps";

const birds: Figure = {
  kind: "data",
  chart: "line",
  labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
  series: [
    { name: "Feeder A", values: [12, 15, 20, 24] },
    { name: "Feeder B", values: [20, 19, 16, 14] },
  ],
  yLabel: "birds",
};

const parts: Part[] = [
  {
    id: "rw-reading-graphs-axes",
    title: "Claim, then axes",
    steps: [
      {
        do: "choose",
        say: "First match each line to **its name**.",
        ask: "How many birds came to Feeder A in week 1?",
        figure: birds,
        options: ["$12$", "$20$", "$24$"],
        right: 0,
        no: [
          null,
          "That is where Feeder B starts. Check the names of the lines.",
          "That is where Feeder A ends, in week 4.",
        ],
        why: "The right line, at the right week.",
      },
      {
        do: "choose",
        say: "Then compare the exact points **the claim names**.",
        text: "Feeder A started with fewer birds than Feeder B but ended with more.",
        ask: "Which weeks do you need?",
        options: ["Weeks 1 and 4", "Weeks 2 and 3", "Only week 4"],
        right: 0,
        no: [
          null,
          "Started and ended: those are the first and the last.",
          "That shows how it ended. You need the start as well.",
        ],
        why: "Started is week 1. Ended is week 4. The middle does not matter.",
      },
    ],
  },
  {
    id: "rw-reading-graphs-why",
    title: "A graph never says why",
    steps: [
      {
        do: "sort",
        say: "A graph shows **what** happened. Not why, and not what comes next.",
        ask: "Can this graph show it?",
        bins: ["It can", "It cannot"],
        cards: [
          {
            text: "Feeder A went from 12 birds to 24.",
            bin: 0,
            no: "Both numbers are on the graph.",
          },
          {
            text: "Birds like seed better than suet.",
            bin: 1,
            no: "That is a reason. The graph only counts birds.",
          },
          {
            text: "By week 4, Feeder A was ahead.",
            bin: 0,
            no: "24 against 14: it is on the graph.",
          },
          { text: "Next month, Feeder B will be empty.", bin: 1, no: "The graph stops at week 4." },
        ],
        why: "If it says because or will, the graph cannot back it up.",
      },
      {
        do: "choose",
        say: "Now the one that shows **the whole claim**.",
        text: "Feeder A started with fewer birds but ended with more.",
        figure: birds,
        options: [
          "A went from 12 to 24, while B went from 20 to 14.",
          "A went from 24 to 12, while B went from 14 to 20.",
          "A had 24 birds in week 4.",
        ],
        right: 0,
        no: [
          null,
          "Those are the right numbers, backward in time.",
          "That is only the end, and only one feeder.",
        ],
        why: "Fewer at the start, 12 to 20. More at the end, 24 to 14.",
      },
    ],
  },
];

export default parts;

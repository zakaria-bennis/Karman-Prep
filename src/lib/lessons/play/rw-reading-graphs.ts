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

const visits: Figure = {
  kind: "data",
  chart: "bar",
  labels: ["Mon.", "Wed.", "Fri.", "Sat."],
  values: [
    [20, 25, 40, 60],
    [45, 50, 45, 50],
  ],
  legend: ["Teens", "Adults"],
  yLabel: "visits",
};

const ponds: Figure = {
  kind: "data",
  chart: "scatter",
  points: [
    [1, 3],
    [1.5, 5],
    [2, 4],
    [2.5, 7],
    [3, 6],
    [3.5, 9],
    [4, 8],
    [4.5, 11],
    [5, 10],
  ],
  xLabel: "depth (m)",
  yLabel: "kinds of fish",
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
  {
    id: "rw-reading-graphs-bars-dots",
    title: "Bars and dots",
    steps: [
      {
        do: "choose",
        say: "With bars, the key tells you **whose bar** is whose.",
        ask: "How many teens came on Friday?",
        figure: visits,
        options: ["$45$", "$40$", "$60$"],
        right: 1,
        no: [
          "That is the adults' bar on Friday. Match the color to the key.",
          null,
          "That is the teens' bar, but on Saturday.",
        ],
        why: "The right color, over the right day.",
      },
      {
        do: "choose",
        say: "Words like **only** and **most** reach past one bar.",
        text: "Saturday was the only day when more teens than adults came.",
        ask: "Which bars back that up?",
        figure: visits,
        options: ["Saturday's two bars", "The teens' bar on each day", "Both bars on each day"],
        right: 2,
        no: [
          "They show teens ahead on Saturday. They cannot show it was the only day.",
          "The claim sets teens against adults, so you need the adults too.",
          null,
        ],
        why: "Teens lead 60 to 50 on Saturday, and trail on the other three days.",
      },
      {
        do: "choose",
        say: "With dots, each dot is one thing. Read **the whole cloud**.",
        ask: "Each dot is a pond. What does the graph show?",
        figure: ponds,
        options: [
          "Digging a pond deeper brings in more kinds of fish.",
          "Deeper ponds tend to have more kinds of fish.",
          "A deeper pond always has more kinds of fish.",
        ],
        right: 1,
        no: [
          "That is a cause. The dots only show that the two go together.",
          null,
          "Look at 1.5 meters and 2 meters. The deeper pond has fewer.",
        ],
        why: "The cloud climbs, but not every dot does. Tend to is as far as it goes.",
      },
    ],
  },
];

export default parts;

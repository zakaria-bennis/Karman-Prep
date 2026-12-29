import type { Figure } from "../figures";
import type { Part } from "../steps";

const libraries: Figure = {
  kind: "data",
  chart: "table",
  head: ["Library", "2022", "2024"],
  rows: [
    ["Central", "41,000", "38,000"],
    ["Eastside", "12,000", "19,000"],
    ["Riverside", "9,000", "15,000"],
  ],
};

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
    id: "rw-reading-graphs-claim",
    title: "Claim first, then the figures",
    steps: [
      {
        do: "tap",
        say: "Do not start with the table or the graph. Start with **the claim**.",
        ask: "This claim has two parts. Tap the one about Central.",
        text: "From 2022 to 2024, / both smaller branches became busier, / {even though the Central library lost visitors.}",
        no: "Which piece names Central?",
        why: "Two things to prove: the small ones went up, and Central went down.",
      },
      {
        do: "choose",
        say: "Before you look, say what the figures **must show**.",
        ask: "Both smaller branches became busier, even though Central lost visitors.",
        options: [
          "All three numbers go up.",
          "Central has the highest number.",
          "Two numbers go up, and Central's goes down.",
        ],
        right: 2,
        no: [
          "Central lost visitors, so Central's number has to fall.",
          "The claim is about gaining and losing visitors, not about who has the most.",
          null,
        ],
        why: "Now you know exactly which figures would prove the claim.",
      },
      {
        do: "sort",
        say: "Every one of these is **true**. That is not enough.",
        ask: "Eastside and Riverside are the two small branches. Does the fact help to prove that both got busier?",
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
        figure: libraries,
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
  {
    id: "rw-reading-graphs-axes",
    title: "The points the claim names",
    steps: [
      {
        do: "choose",
        say: "On a graph, compare the exact points **the claim names**.",
        text: "Feeder A started with fewer birds than Feeder B but ended with more.",
        ask: "Which weeks do you need?",
        figure: birds,
        options: ["Weeks 1 and 4", "Weeks 2 and 3", "Only week 4"],
        right: 0,
        no: [
          null,
          "Started and ended: those are the first and the last.",
          "That shows how it ended. You need the start as well.",
        ],
        why: "Started is week 1. Ended is week 4. The middle does not matter.",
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
    id: "rw-reading-graphs-weaken",
    title: "When the question says weaken",
    steps: [
      {
        do: "choose",
        say: "To **weaken** a claim, find the figures that go against the claim.",
        text: "A student claims that both feeders lost birds from week 1 to week 4.",
        ask: "Which data weaken the student's claim?",
        figure: birds,
        options: [
          "Feeder B fell from 20 birds to 14.",
          "Feeder A rose from 12 birds to 24.",
          "In week 2, Feeder B had 19 birds.",
        ],
        right: 1,
        no: [
          "Feeder B did lose birds, so that fits the claim.",
          null,
          "One week cannot show a loss or a gain.",
        ],
        why: "The claim says both feeders. One feeder that gained birds goes against the claim.",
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
        ask: "Feeder A went from 12 birds to 24, and Feeder B from 20 to 14. Can the graph show it?",
        bins: ["It can", "It cannot"],
        cards: [
          {
            text: "Feeder A doubled its number of birds.",
            bin: 0,
            no: "From 12 to 24 is twice as many, and both numbers are on the graph.",
          },
          {
            text: "Birds like the seed in Feeder A better.",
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
    ],
  },
  {
    id: "rw-reading-graphs-bars-dots",
    title: "Only, most and tend to",
    steps: [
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

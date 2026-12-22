import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-circles-slice",
    title: "Every slice is a fraction of the circle",
    steps: [
      {
        do: "move",
        say: "The angle tells you **how much** of the circle a slice takes.",
        ask: "Open the slice to $72^\\circ$.",
        scene: {
          kind: "slice",
          from: 180,
          to: 72,
          step: 12,
          read: "share",
          whole: { of: 100, unit: "π" },
        },
        no: "Drag the edge until the angle reads $72^\\circ$.",
        why: "72 of 360 is one fifth. So it is a fifth of the area: $20\\pi$ of $100\\pi$.",
      },
      {
        do: "sort",
        say: "An **arc** is a length. A **sector** is an area.",
        ask: "Which whole does it take a fraction of?",
        bins: ["$2\\pi r$", "$\\pi r^2$"],
        cards: [
          { text: "the length of an arc", bin: 0, no: "An arc is a piece of the way around." },
          { text: "the area of a slice", bin: 1, no: "A slice is a piece of the inside." },
          {
            text: "how far a point on a wheel rolls",
            bin: 0,
            no: "It rolls along the edge, so it is a length.",
          },
          {
            text: "how much lawn a sprinkler reaches",
            bin: 1,
            no: "Lawn covers the inside, so it is an area.",
          },
        ],
        why: "Around: $2\\pi r$. Inside: $\\pi r^2$.",
      },
    ],
  },
  {
    id: "m-circles-fraction",
    title: "Arcs, and angles on the edge",
    steps: [
      {
        do: "work",
        say: "It runs backward too.",
        text: "The radius is 9 and an arc is $3\\pi$ long. What is its angle?",
        lines: [
          {
            say: "The whole way around",
            show: "$2\\pi(9) = 18\\pi$",
            wrong: ["$\\pi(9)^2 = 81\\pi$"],
            no: ["That is the area. An arc is a length."],
          },
          {
            say: "The arc's fraction",
            show: "$\\frac{3\\pi}{18\\pi} = \\frac{1}{6}$",
            wrong: ["$\\frac{18\\pi}{3\\pi} = 6$"],
            no: ["Part over whole, so the 3 goes on top."],
          },
          {
            say: "The same fraction of 360",
            show: "$\\frac{1}{6} \\cdot 360 = 60$",
            wrong: ["$\\frac{1}{6} \\cdot 180 = 30$"],
            no: ["All the way around is 360."],
          },
        ],
        why: "$60^\\circ$: one sixth of the edge, one sixth of the turn.",
      },
      {
        do: "choose",
        say: "An angle with its corner **on the circle** is half the one at the center.",
        ask: "Say the one at the center is $130^\\circ$. How big is the one on the circle?",
        figure: { kind: "circle", angle: 80, show: "inscribed" },
        options: ["$130^\\circ$", "$65^\\circ$", "$260^\\circ$"],
        right: 1,
        no: [
          "It opens on the same arc, but from further away. It is smaller.",
          null,
          "From further away it looks smaller, not bigger.",
        ],
        why: "The same arc, seen from the edge: half of 130.",
      },
    ],
  },
];

export default parts;

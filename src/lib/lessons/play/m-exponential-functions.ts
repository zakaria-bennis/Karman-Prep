import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-exponential-functions-factor",
    title: "A percent change is one multiplication",
    steps: [
      {
        do: "fill",
        say: "Growing by 5% means **keeping all of it** and adding 5%.",
        ask: "What do you multiply by?",
        text: "600 deer, one year later: $600$ times []",
        tiles: ["$0.05$", "$1.05$", "$1.5$"],
        right: 1,
        no: ["That leaves only 5% of the herd. 30 deer!", null, "1.5 is growing by 50%."],
        why: "$1 + 0.05$. The 1 keeps the herd, and the 0.05 is the growth.",
      },
      {
        do: "sort",
        say: "Under 1 it shrinks. Over 1 it grows.",
        ask: "What happens each year?",
        bins: ["Grows", "Shrinks"],
        cards: [
          { text: "$200(1.3)^t$", bin: 0, no: "1.3 is more than 1, so it grows by 30%." },
          { text: "$900(0.85)^t$", bin: 1, no: "0.85 is less than 1, so some is lost each year." },
          { text: "$50(1.02)^t$", bin: 0, no: "1.02 is a little more than 1, so it grows by 2%." },
          { text: "$80(0.5)^t$", bin: 1, no: "0.5 keeps half, so it shrinks." },
        ],
        why: "Only the number under the $t$ decides. The one in front is the start.",
      },
      {
        do: "choose",
        say: "0.85 is what it **keeps**, not what it loses.",
        text: "A car is worth $V(t) = 18{,}000(0.85)^t$ dollars after $t$ years.",
        ask: "How much of its value does it lose each year?",
        options: ["$85\\%$", "$15\\%$", "$0.85\\%$"],
        right: 1,
        no: ["It keeps 85%. So how much is gone?", null, "0.85 is 85%, and that is what it keeps."],
        why: "It keeps 85% and loses the other 15%.",
      },
    ],
  },
  {
    id: "m-exponential-functions-model",
    title: "Start times factor",
    steps: [
      {
        do: "build",
        say: "Start, times the factor, to the number of steps.",
        text: "600 deer now, growing 5% each year. How many after $t$ years?",
        tiles: ["$600$", "$(1.05)$", "$^{t}$", "$(0.05)$", "$^{5}$"],
        use: 3,
        no: "Start with the herd now. Then the factor for one year, raised to the years.",
        why: "Each year multiplies by 1.05 again, so the years go up in the exponent.",
      },
      {
        do: "choose",
        say: "Each year's 5% is taken from a **bigger** herd.",
        ask: "After 3 years, how much has the herd grown?",
        options: ["Exactly 15%", "A little more than 15%", "A little less than 15%"],
        right: 1,
        no: [
          "That would be 5% of the first herd every time. The herd keeps getting bigger.",
          null,
          "Each year adds 5% of a bigger number, so it is more.",
        ],
        why: "$1.05^3$ is about 1.158, so it grew by almost 16%.",
      },
    ],
  },
];

export default parts;

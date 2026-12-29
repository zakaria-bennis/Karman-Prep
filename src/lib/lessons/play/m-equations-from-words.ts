import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-equations-from-words-two",
    title: "One number comes once, one comes each time",
    steps: [
      {
        do: "sort",
        say: "Every story like this has a **start** and a **rate**.",
        ask: "Which one is each of these?",
        bins: ["Start", "Rate"],
        cards: [
          {
            text: "a 60 dollar visit fee",
            bin: 0,
            no: "You pay it once, however long the job is.",
          },
          {
            text: "45 dollars for each hour",
            bin: 1,
            no: "For each hour: it comes again and again.",
          },
          { text: "the tank holds 600 liters", bin: 0, no: "That is where the story begins." },
          {
            text: "it drains 15 liters per minute",
            bin: 1,
            no: "Per minute: it happens every minute.",
          },
        ],
        why: "Once is the start. Each, every and per are the rate.",
      },
      {
        do: "build",
        say: "Total = start + rate times how many.",
        text: "A plumber charges a 60 dollar visit fee plus 45 dollars for each hour, $h$.",
        ask: "Build the total charge, $C$.",
        tiles: ["$C$", "$=$", "$60$", "$+$", "$45h$", "$60h$", "$45$"],
        use: 5,
        also: [
          [0, 1, 4, 3, 2],
          [2, 3, 4, 1, 0],
          [4, 3, 2, 1, 0],
        ],
        no: "The hours multiply what is charged each hour. The fee comes only once.",
        why: "Zero hours costs 60, the fee alone. Each hour adds 45.",
        at: { C: 150, h: 2 },
      },
    ],
  },
  {
    id: "m-equations-from-words-start",
    title: "Start plus rate",
    steps: [
      {
        do: "fill",
        say: "If the amount goes **down**, the rate gets a minus.",
        text: "600 liters, losing 15 each minute: $A = 600$ [] $15t$",
        tiles: ["$+$", "$-$"],
        right: 1,
        no: ["The tank is draining. After one minute it holds less than 600.", null],
        why: "After 1 minute it holds 585. A minus takes water away.",
      },
      {
        do: "work",
        say: "When will the tank hold 240 liters?",
        text: "$A = 600 - 15t$",
        at: { t: 24 },
        lines: [
          {
            say: "Put the 240 in its place.",
            show: "$600 - 15t = 240$",
            wrong: ["$600 - 15(240) = t$"],
            no: ["240 is liters, so it goes in for $A$, the amount. $t$ is the time."],
          },
          {
            say: "Take 600 from both sides.",
            show: "$-15t = -360$",
            wrong: ["$-15t = 840$"],
            no: ["$240 - 600$ is $-360$."],
          },
          {
            say: "Divide by $-15$.",
            show: "$t = 24$",
            wrong: ["$t = -24$"],
            no: ["A minus divided by a minus is a plus."],
          },
        ],
        why: "24 minutes. It loses $15 \\cdot 24 = 360$ liters, and 240 are left.",
      },
      {
        do: "choose",
        say: "Try a number from the story. $m = 0$ is the easiest.",
        text: "A gym costs 30 dollars to join and 12 dollars a month. $C$ is the total cost for $m$ months. Which equation gives $C = 30$ at $m = 0$?",
        options: ["$C = 12 + 30m$", "$C = 30 + 12m$", "$C = 42m$"],
        right: 1,
        no: [
          "At $m = 0$ this gives 12. You pay 30 before the first month.",
          null,
          "At $m = 0$ this gives 0, but joining costs 30.",
        ],
        why: "The number that stands alone is what you pay at the start.",
      },
    ],
  },
  {
    id: "m-equations-from-words-kinds",
    title: "Two kinds of items, one total",
    steps: [
      {
        do: "build",
        say: "Two kinds of items need two letters. Each letter gets its **own** price.",
        text: "$n$ notebooks at 3 dollars each and $f$ folders at 2 dollars each cost 46 dollars in all.",
        ask: "Build the equation.",
        tiles: ["$3n$", "$+$", "$2f$", "$=$", "$46$", "$3f$", "$2n$"],
        use: 5,
        also: [
          [2, 1, 0, 3, 4],
          [4, 3, 0, 1, 2],
          [4, 3, 2, 1, 0],
        ],
        at: { n: 10, f: 8 },
        no: "The 3 dollars belong to the notebooks, $n$. The 2 dollars belong to the folders, $f$.",
        why: "$3n$ is the money for notebooks, $2f$ is the money for folders, and 46 is both.",
      },
      {
        do: "work",
        say: "Once one count is known, only one letter is left.",
        text: "$3n + 2f = 46$ with 6 notebooks. How many folders?",
        at: { n: 6, f: 14 },
        lines: [
          {
            say: "Put in the 6",
            show: "$3(6) + 2f = 46$",
            wrong: ["$3n + 2(6) = 46$"],
            no: ["6 counts the notebooks, so 6 goes in for $n$."],
          },
          {
            say: "Take 18 from both sides",
            show: "$2f = 28$",
            wrong: ["$2f = 64$"],
            no: ["The 18 is added on the left, so subtract 18."],
          },
          {
            say: "Divide by 2",
            show: "$f = 14$",
            wrong: ["$f = 26$"],
            no: ["The 2 multiplies $f$. Divide by 2, do not subtract."],
          },
        ],
        why: "6 notebooks cost 18 dollars and 14 folders cost 28. Together that is 46.",
      },
    ],
  },
];

export default parts;

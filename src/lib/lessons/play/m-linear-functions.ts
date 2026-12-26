import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-linear-functions-in-out",
    title: "Inside the parentheses goes in. What it equals comes out",
    steps: [
      {
        do: "tap",
        say: "In $f(3) = 11$, one number goes **in** and one comes **out**.",
        ask: "Tap the one that goes in.",
        text: "$f($ {$3$} $)$ $=$ $11$",
        no: "What goes in sits inside the parentheses.",
        why: "In goes 3, out comes 11. On the graph that is the point $(3, 11)$.",
      },
      {
        do: "sort",
        say: "Where does the number sit?",
        ask: "Is 8 the input or the output?",
        bins: ["Input", "Output"],
        cards: [
          { text: "$f(8) = 3$", bin: 0, no: "The 8 is inside the parentheses, so it goes in." },
          { text: "$f(k) = 8$", bin: 1, no: "The 8 is what $f$ equals, so it comes out." },
          {
            text: "What is $g(8)$?",
            bin: 0,
            no: "The 8 is inside the parentheses, so it goes in.",
          },
          {
            text: "For what $x$ is $g(x) = 8$?",
            bin: 1,
            no: "The 8 is what $g$ equals, so it comes out.",
          },
        ],
        why: "Inside goes in. After the equals sign comes out.",
      },
    ],
  },
  {
    id: "m-linear-functions-which",
    title: "Input or output?",
    steps: [
      {
        do: "work",
        say: "An **input** goes in for every $x$. Keep it in parentheses.",
        text: "$g(x) = -3x + 10$. What is $g(-4)$?",
        at: {},
        lines: [
          {
            say: "Put $-4$ in for $x$",
            show: "$-3(-4) + 10$",
            wrong: ["$-3 - 4 + 10$"],
            no: ["The $-3$ multiplies $x$. Without parentheses it turned into a subtraction."],
          },
          {
            say: "Work it out",
            show: "$22$",
            wrong: ["$-2$"],
            no: ["$-3$ times $-4$ is $+12$."],
          },
        ],
        why: "In goes $-4$, out comes 22.",
      },
      {
        do: "work",
        say: "An **output** is what the whole rule equals. Solve for $x$.",
        text: "A ride of $d$ miles costs $F(d) = 2.5d + 4$. If $F(k) = 29$, what is $k$?",
        at: { k: 10 },
        lines: [
          {
            say: "Set it up",
            show: "$2.5k + 4 = 29$",
            wrong: ["$k = 2.5(29) + 4$"],
            no: ["29 is the fare, what comes out. It does not go in for $d$."],
          },
          {
            say: "Take 4 from both sides",
            show: "$2.5k = 25$",
            wrong: ["$2.5k = 33$"],
            no: ["The 4 is added, so subtract it."],
          },
          { say: "Divide by 2.5", show: "$k = 10$" },
        ],
        why: "A 10 mile ride costs 29 dollars.",
      },
      {
        do: "choose",
        say: "In a story, the number in front of the letter is the **change**.",
        text: "A laptop has $L(t) = 120 - 4t$ minutes of battery left after $t$ minutes of video. What is the 4?",
        options: [
          "It had 4 minutes of battery at the start.",
          "Each minute of video uses 4 minutes of battery.",
          "The battery runs out after 4 minutes.",
        ],
        right: 1,
        no: [
          "At $t = 0$ it has 120. That is the start.",
          null,
          "After 4 minutes it still has $120 - 16 = 104$ left.",
        ],
        why: "120 is the start. The 4 is lost again each minute.",
      },
    ],
  },
];

export default parts;

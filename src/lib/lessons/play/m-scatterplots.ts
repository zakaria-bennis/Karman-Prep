import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-scatterplots-line",
    title: "The line is the model, not the dots",
    steps: [
      {
        do: "move",
        say: "A line of best fit runs through the **middle** of the dots.",
        ask: "Move the two ends until it does.",
        scene: {
          kind: "fit",
          x: [0, 8],
          y: [0, 10],
          points: [
            [1, 2.5],
            [2, 2.5],
            [3, 4],
            [4, 4],
            [5, 5.5],
            [6, 6.5],
            [7, 6.5],
          ],
          from: [0, 9],
          to: [0.75, 1.5],
          near: 0.5,
        },
        no: "About as many dots above it as below it, from one end to the other.",
        why: "Some dots sit above it, some below, and it follows the climb.",
      },
      {
        do: "fill",
        say: "To predict, put the $x$ into the **line**. Leave the dots alone.",
        ask: "The line is $y = 5x + 52$. What does it predict for 6.5 hours?",
        text: "$y = 5(6.5) + 52 =$ []",
        at: { y: 84.5 },
        tiles: ["$83$", "$84.5$", "$63.5$"],
        right: 1,
        no: [
          "That may be the nearest dot. The prediction comes from the line.",
          null,
          "5 times 6.5 is 32.5. Add 52 to that.",
        ],
        why: "$32.5 + 52 = 84.5$.",
      },
    ],
  },
  {
    id: "m-scatterplots-meaning",
    title: "Plug into the line",
    steps: [
      {
        do: "work",
        say: "A **residual** is actual minus predicted.",
        text: "The line $y = 12x + 40$ predicts the price of a house, $y$, in thousands of dollars, from its size, $x$, in hundreds of square feet. A house with $x = 15$ sold for 205 thousand dollars.",
        lines: [
          {
            say: "What the line says",
            show: "$12(15) + 40 = 220$",
            wrong: ["$12(205) + 40 = 2500$"],
            no: ["205 is a price, a $y$. The 15 goes in for $x$."],
          },
          {
            say: "Actual minus predicted",
            show: "$205 - 220 = -15$",
            wrong: ["$220 - 205 = 15$"],
            no: ["That is backward. Actual comes first."],
          },
        ],
        why: "It sold for 15 thousand less than the line says, so the dot is below the line.",
      },
      {
        do: "choose",
        say: "The slope is the change in $y$ for **one more** $x$.",
        text: "$y = 5x + 52$, where $x$ is hours of practice and $y$ is a quiz score.",
        ask: "What is the 5?",
        options: [
          "A student who does not practice scores about 5.",
          "One more hour goes with about 5 more points.",
          "It takes about 5 hours to raise a score.",
        ],
        right: 1,
        no: [
          "With $x = 0$ the line gives 52. That is the score without practice.",
          null,
          "The 5 is points for each hour, not hours.",
        ],
        why: "One hour more, 5 points more. The 52 is the score at zero hours.",
      },
      {
        do: "choose",
        say: "Trust the line only **near the data**.",
        text: "The students practiced between 1 and 8 hours.",
        ask: "Which prediction would you trust most?",
        options: ["At 5 hours", "At 40 hours"],
        right: 0,
        no: [null, "No one practiced that long. The line would say 252 points on a quiz."],
        why: "5 hours is inside the data. 40 is far outside it.",
      },
    ],
  },
  {
    id: "m-scatterplots-graph",
    title: "No equation? Read the graph",
    steps: [
      {
        do: "choose",
        say: "For the slope of a drawn line, take **two points on the line**, not two dots.",
        figure: {
          kind: "data",
          chart: "scatter",
          points: [
            [1, 15],
            [2, 15],
            [3, 11],
            [4, 11],
            [5, 7],
            [6, 7],
            [7, 3],
            [8, 3],
          ],
          fit: [-2, 18],
        },
        ask: "The line passes through $(1, 16)$ and $(6, 6)$. What is its slope?",
        options: ["$2$", "$-\\frac{1}{2}$", "$-2$"],
        right: 2,
        no: [
          "The line goes down from left to right, so the slope is negative.",
          "That is run over rise. Put the change in $y$ on top.",
          null,
        ],
        why: "$\\frac{6 - 16}{6 - 1} = \\frac{-10}{5} = -2$.",
      },
      {
        do: "choose",
        say: "Do the dots **curve**? Then a line does not fit. Check the start, then rise or fall.",
        figure: {
          kind: "data",
          chart: "scatter",
          points: [
            [0, 5],
            [1, 10],
            [2, 20],
            [3, 40],
          ],
        },
        ask: "Which equation fits these dots?",
        options: ["$y = 5(2)^x$", "$y = 5(0.5)^x$", "$y = 40(2)^x$"],
        right: 0,
        no: [
          null,
          "Times 0.5 makes the values fall. These dots rise.",
          "At $x = 0$ this gives 40. The first dot is at 5.",
        ],
        why: "The dots start at 5 and double each time: 5, 10, 20, 40.",
      },
    ],
  },
];

export default parts;

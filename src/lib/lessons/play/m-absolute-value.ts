import type { PlaneItem } from "../figures";
import type { Part } from "../steps";

/** The graph of y = |x - h| from its corner out to `reach` on both sides. */
const vee = (h: number, reach: number): PlaneItem[] =>
  [-reach, reach].map((x) => ({ segment: [h, 0, h + x, reach], tone: "blue", solid: true }));

const parts: Part[] = [
  {
    id: "m-absolute-value-two-cases",
    title: "Bars alone, then two equations",
    steps: [
      {
        do: "choose",
        say: "The absolute value of a number is its **distance from 0**.",
        ask: "Which numbers make $|x| = 6$ true?",
        options: ["Only $6$", "$6$ and $-6$", "Only $-6$"],
        right: 1,
        no: [
          "$-6$ is 6 away from 0 too, so $|-6| = 6$.",
          null,
          "$6$ is 6 away from 0 too, so $|6| = 6$.",
        ],
        why: "Both numbers are 6 away from 0, one on each side.",
      },
      {
        do: "fill",
        say: "To find a value, work out the **inside** first. If the inside is negative, drop the minus sign.",
        text: "$f(x) = 3|x - 4| - 10$, so $f(-1) = 3 \\cdot$ [] $-\\,10$",
        tiles: ["$-5$", "$5$", "$3$"],
        right: 1,
        no: [
          "$-1 - 4$ is $-5$, and the absolute value of $-5$ is 5.",
          null,
          "$-1 - 4$ is $-5$, not $-3$. Now take its absolute value.",
        ],
        why: "$|-5| = 5$, so $f(-1) = 3 \\cdot 5 - 10 = 5$.",
      },
      {
        do: "work",
        say: "The inside can equal the number **or** its opposite.",
        text: "What is the negative solution of $|2x - 5| = 11$?",
        at: { x: -3 },
        lines: [
          {
            say: "$2x - 5 = 11$ gives 8. Now the other equation",
            show: "$2x - 5 = -11$",
            wrong: ["$2x + 5 = 11$", "$-2x - 5 = 11$"],
            no: [
              "Keep the inside as written. Only the 11 changes sign.",
              "Keep the inside as written. Only the 11 changes sign.",
            ],
          },
          {
            say: "Add 5 to both sides",
            show: "$2x = -6$",
            wrong: ["$2x = -16$"],
            no: ["$-11 + 5$ is $-6$. You subtracted 5."],
          },
          { say: "Divide by 2", show: "$x = -3$" },
        ],
        why: "Check: $2(-3) - 5 = -11$, and $|-11| = 11$. The two solutions are 8 and $-3$.",
      },
      {
        do: "work",
        say: "Get the bars **alone** before you write two equations.",
        text: "$4|x - 3| + 2 = 14$",
        lines: [
          {
            say: "Subtract 2 from both sides",
            show: "$4|x - 3| = 12$",
            wrong: ["$4|x - 3| = 16$"],
            no: ["The 2 is added on the left, so subtract 2 from 14."],
          },
          {
            say: "Divide by 4",
            show: "$|x - 3| = 3$",
            wrong: ["$|x - 3| = 8$"],
            no: ["The 4 multiplies the bars, so divide 12 by 4."],
          },
          {
            say: "The inside is 3 or $-3$",
            show: "$x = 6$ or $x = 0$",
            wrong: ["$x = 6$ or $x = -6$"],
            no: ["$x - 3 = -3$ gives $x = 0$. The 3 changes sign, not the answer."],
          },
        ],
        why: "The sum of the solutions is $6 + 0 = 6$. Many questions ask for that sum.",
      },
      {
        do: "work",
        say: "Everything over one number? **Multiply** first.",
        text: "$\\frac{|x - 5| + 2}{3} = 4$",
        lines: [
          {
            say: "Multiply both sides by 3",
            show: "$|x - 5| + 2 = 12$",
            wrong: ["$|x - 5| + 2 = \\frac{4}{3}$"],
            no: ["That divides by 3. Multiply both sides by 3."],
          },
          { say: "Subtract 2", show: "$|x - 5| = 10$" },
          {
            say: "The inside is 10 or $-10$",
            show: "$x = 15$ or $x = -5$",
            wrong: ["$x = 15$ or $x = -15$"],
            no: ["$x - 5 = -10$ gives $x = -5$."],
          },
        ],
        why: "Check 15: $\\frac{10 + 2}{3} = 4$. Check $-5$: the same.",
      },
    ],
  },
  {
    id: "m-absolute-value-count",
    title: "Two solutions, one, or none",
    steps: [
      {
        do: "sort",
        say: "An absolute value is **never negative**. Get the bars alone, then look.",
        ask: "Does the equation have a solution?",
        bins: ["Has a solution", "No solution"],
        cards: [
          { text: "$|x - 4| = 9$", bin: 0, no: "The inside can be 9 or $-9$: two solutions." },
          { text: "$|x + 2| = -5$", bin: 1, no: "A distance cannot be $-5$." },
          {
            text: "$|x| + 8 = 3$",
            bin: 1,
            no: "Subtract 8: $|x| = -5$. An absolute value is never negative.",
          },
          {
            text: "$|x| - 8 = -3$",
            bin: 0,
            no: "Add 8: $|x| = 5$. That has two solutions, 5 and $-5$.",
          },
          { text: "$|x - 1| = 0$", bin: 0, no: "The inside can be 0, at $x = 1$." },
        ],
        why: "With the bars alone: a positive number gives two solutions, 0 gives one, a negative number gives none.",
      },
      {
        do: "choose",
        say: "**Exactly one** solution means the bars, alone, equal **0**.",
        text: "$2|x + 5| - 6 = k$ has exactly one solution.",
        ask: "What is the value of $k$?",
        options: ["$0$", "$-5$", "$-6$"],
        right: 2,
        no: [
          "With $k = 0$, $|x + 5| = 3$, and that has two solutions.",
          "$-5$ is the solution $x$. The question asks for $k$.",
          null,
        ],
        why: "Put 0 in for the bars: $2 \\cdot 0 - 6 = -6$.",
      },
    ],
  },
  {
    id: "m-absolute-value-graph",
    title: "The graph is a V",
    steps: [
      {
        do: "move",
        say: "The blue V is $y = |x - 2|$. The green line is $y = 3$.",
        ask: "Drag the point to the **smaller** solution of $|x - 2| = 3$.",
        scene: {
          kind: "point",
          x: [-4, 8],
          y: [-1, 7],
          from: [2, 5],
          to: [[-1, 3]],
          draw: [...vee(2, 5), { line: [0, 3], tone: "green" }],
        },
        no: "The V meets the line twice. Take the meeting point on the left.",
        why: "The graphs meet at $x = -1$ and $x = 5$. Both are 3 away from 2.",
      },
      {
        do: "fill",
        say: "The V turns where the inside is **0**.",
        text: "The graph of $y = |x + 3| - 2$ turns at the point []",
        tiles: ["$(3, -2)$", "$(-3, -2)$", "$(-3, 2)$"],
        right: 1,
        no: [
          "At $x = 3$ the inside is 6. Which $x$ makes $x + 3$ equal 0?",
          null,
          "When the bars are 0, $y = 0 - 2$.",
        ],
        why: "$x + 3 = 0$ at $x = -3$, and there $y = -2$, the lowest value.",
      },
    ],
  },
  {
    id: "m-absolute-value-inequalities",
    title: "Less than: between. Greater than: outside",
    steps: [
      {
        do: "choose",
        say: "$|x - 5| \\le 2$ says that $x$ is **at most 2 away** from 5.",
        ask: "Which numbers are those?",
        options: ["$3 \\le x \\le 7$", "$x \\le 3$ or $x \\ge 7$", "$x \\le 7$"],
        right: 0,
        no: [
          null,
          "Those numbers are 2 or more away from 5. Try 100.",
          "Try 0. It is less than 7, but it is 5 away from 5.",
        ],
        why: "2 to the left of 5 is 3, and 2 to the right is 7.",
      },
      {
        do: "sort",
        say: "Small distances stay **between** two numbers. Large distances lie **outside** them.",
        ask: "Where are the solutions?",
        bins: ["Between", "Outside"],
        cards: [
          { text: "$|x| < 4$", bin: 0, no: "Less than 4 away from 0: between $-4$ and 4." },
          {
            text: "$|x - 1| \\ge 6$",
            bin: 1,
            no: "6 or more away from 1: $x \\le -5$ or $x \\ge 7$.",
          },
          {
            text: "$|x + 3| > 2$",
            bin: 1,
            no: "More than 2 away from $-3$: outside $-5$ and $-1$.",
          },
          {
            text: "$|2x| \\le 10$",
            bin: 0,
            no: "$2x$ is between $-10$ and 10, so $x$ is between $-5$ and 5.",
          },
        ],
        why: "Not sure? Put one number from each region into the inequality.",
      },
    ],
  },
];

export default parts;

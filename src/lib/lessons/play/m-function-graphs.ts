import type { PlaneItem } from "../figures";
import type { Part } from "../steps";

const curve: PlaneItem = { parabola: [1, 1, -4], tone: "blue" };

const parts: Part[] = [
  {
    id: "m-function-graphs-read",
    title: "The input is x. The output is the height",
    steps: [
      {
        do: "move",
        say: "$f(4)$ is the **height** of the graph at $x = 4$.",
        ask: "Drag the point to the place on the graph that shows $f(4)$.",
        scene: { kind: "point", x: [-4, 6], y: [-6, 8], from: [0, 3], to: [[4, 5]], draw: [curve] },
        no: "Go to 4 on the $x$-axis. Then go straight up to the curve.",
        why: "The point is $(4, 5)$, so $f(4) = 5$.",
      },
      {
        do: "move",
        say: "$f(x) = -3$ gives you the **height**. Now $x$ is missing.",
        ask: "Drag the point to a place on the graph where $f(x) = -3$.",
        scene: {
          kind: "point",
          x: [-4, 6],
          y: [-6, 8],
          from: [4, 2],
          to: [
            [0, -3],
            [2, -3],
          ],
          draw: [curve],
        },
        no: "Go to $-3$ on the $y$-axis. Then go sideways to the curve.",
        why: "$f(0) = -3$ and $f(2) = -3$. One height can belong to two values of $x$.",
      },
      {
        do: "sort",
        say: "Inside the parentheses is the input. After the equals sign is the output.",
        ask: "What do you look for on the graph?",
        bins: ["The height", "The x-value"],
        cards: [
          { text: "$f(5)$", bin: 0, no: "5 is the input, so $x = 5$ is known. Find the height." },
          { text: "$f(x) = 5$", bin: 1, no: "5 is the output, so the height is known. Find $x$." },
          {
            text: "$f(0)$",
            bin: 0,
            no: "$x = 0$ is known. The height there is the $y$-intercept.",
          },
          {
            text: "$f(x) = 0$",
            bin: 1,
            no: "The height 0 is known. Those $x$ values are the $x$-intercepts.",
          },
        ],
        why: "$f(0)$ is on the $y$-axis. $f(x) = 0$ is on the $x$-axis.",
      },
      {
        do: "choose",
        say: "A table works the same way: find the input in the **$x$** column.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "f(x)"],
          rows: [
            ["1", "3"],
            ["2", "1"],
            ["3", "4"],
            ["4", "2"],
          ],
        },
        ask: "What is $f(3)$?",
        options: ["$1$", "$3$", "$4$"],
        right: 2,
        no: [
          "At $x = 1$ the output is 3. You need the row where $x$ is 3.",
          "3 is the input. Read the number beside it.",
          null,
        ],
        why: "In the row where $x$ is 3, $f(x)$ is 4.",
      },
    ],
  },
  {
    id: "m-function-graphs-shift",
    title: "Outside: up or down. Inside: sideways, the other way",
    steps: [
      {
        do: "move",
        say: "**Outside** the parentheses, the sign means what it says.",
        ask: "This is $y = x^2$. Move it to $y = x^2 + 3$.",
        scene: { kind: "parabola", x: [-6, 6], y: [-3, 9], a: 1, from: [0, 0], to: [0, 3] },
        no: "Plus 3 on the outside lifts every point by 3.",
        why: "Every height is 3 greater, so the whole graph is 3 higher.",
      },
      {
        do: "move",
        say: "**Inside**, the graph goes the opposite way.",
        ask: "Move $y = x^2$ to $y = (x - 3)^2$.",
        scene: { kind: "parabola", x: [-6, 6], y: [-3, 9], a: 1, from: [0, 0], to: [3, 0] },
        no: "The curve turns where $x - 3$ is 0. Which $x$ is that?",
        why: "Minus 3 inside moves the graph **right** 3: at $x = 3$ the inside is 0.",
      },
      {
        do: "choose",
        say: "Now both. Track one point.",
        text: "The point $(1, 4)$ is on the graph of $y = f(x)$.",
        ask: "Which point must be on the graph of $y = f(x - 3) - 2$?",
        options: ["$(4, 2)$", "$(-2, 2)$", "$(4, 6)$"],
        right: 0,
        no: [
          null,
          "Minus 3 inside moves the graph right, not left.",
          "Minus 2 outside moves the graph down, not up.",
        ],
        why: "Right 3 and down 2, from $(1, 4)$ to $(4, 2)$.",
      },
      {
        do: "choose",
        say: "A minus sign in front of $f$ turns every height into its **opposite**.",
        text: "The point $(2, 5)$ is on the graph of $y = f(x)$.",
        ask: "Which point must be on the graph of $y = -f(x)$?",
        options: ["$(-2, 5)$", "$(2, -5)$", "$(-2, -5)$"],
        right: 1,
        no: [
          "The minus sign is outside, so $x$ stays 2.",
          null,
          "Only the height changes. $x$ stays 2.",
        ],
        why: "At $x = 2$ the height was 5. Now the height is $-5$.",
      },
      {
        do: "choose",
        say: "A minus sign **inside** turns every $x$ into its opposite.",
        text: "The point $(2, 5)$ is on the graph of $y = f(x)$.",
        ask: "Which point must be on the graph of $y = f(-x)$?",
        options: ["$(-2, 5)$", "$(2, -5)$", "$(-2, -5)$"],
        right: 0,
        no: [
          null,
          "The minus sign is inside, so the height stays 5.",
          "Only $x$ changes. The height stays 5.",
        ],
        why: "Put in $-2$: $f(-(-2)) = f(2) = 5$.",
      },
    ],
  },
  {
    id: "m-function-graphs-rule",
    title: "Write the rule, or undo the shift",
    steps: [
      {
        do: "choose",
        say: "To move right 4, write $x - 4$ in place of **every** $x$.",
        text: "$f(x) = \\frac{6}{x} + 2$. The graph of $f$ is moved right 4 and down 5.",
        ask: "Which rule does the new graph have?",
        options: ["$\\frac{6}{x + 4} - 3$", "$\\frac{6}{x - 4} - 3$", "$\\frac{6}{x} - 7$"],
        right: 1,
        no: [
          "$x + 4$ moves the graph left 4.",
          null,
          "That only moves the graph down 9. The 4 belongs with $x$.",
        ],
        why: "Right 4: $x$ becomes $x - 4$. Down 5: $2 - 5 = -3$.",
      },
      {
        do: "fill",
        say: "The graph of $y = f(x) + 2$ is 2 **higher** than $f$. Take the 2 off to get $f$.",
        text: "The graph of $y = f(x) + 2$ passes through $(0, 9)$, so $f(0) =$ []",
        tiles: ["$7$", "$9$", "$11$"],
        right: 0,
        no: [
          null,
          "9 is $f(0) + 2$. Take the 2 off.",
          "That adds the 2 again. $f$ itself is lower.",
        ],
        why: "$f(0) + 2 = 9$, so $f(0) = 7$.",
      },
    ],
  },
];

export default parts;

import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-slope-and-rate-of-change-steep",
    title: "Slope is how far up for each step right",
    steps: [
      {
        do: "move",
        say: "A slope of 2 goes **up 2** for each step right.",
        ask: "Tilt the line until its slope is 2.",
        scene: { kind: "line", x: [-3, 3], y: [-4, 6], from: [0, 1], to: [2, 1], only: "m" },
        no: "It crosses at 1. One step to the right, it should be 2 higher.",
        why: "From 1 up to 3 in one step. The number in front of $x$ is the slope.",
      },
      {
        do: "move",
        say: "A falling line has a **negative** slope.",
        ask: "Make it fall 3 for each step right.",
        scene: { kind: "line", x: [-3, 3], y: [-4, 6], from: [1, 2], to: [-3, 2], only: "m" },
        no: "It crosses at 2. One step to the right, it should be 3 lower.",
        why: "From 2 down to $-1$ in one step, so the slope is $-3$.",
      },
      {
        do: "fill",
        say: "In an equation, the slope shows only once **$y$ is alone**.",
        text: "$3x - 2y = 8$ is the same as $y =$ [] $x - 4$",
        at: { x: 4, y: 2 },
        tiles: ["$3$", "$-\\frac{3}{2}$", "$\\frac{3}{2}$"],
        right: 2,
        no: [
          "The 3 is the slope only when $y$ stands alone. Divide by the $-2$ too.",
          "$-2y = -3x + 8$. A minus divided by a minus is a plus.",
          null,
        ],
        why: "$-2y = -3x + 8$. Divide every term by $-2$, and the slope is $\\frac{3}{2}$.",
      },
    ],
  },
  {
    id: "m-slope-and-rate-of-change-over",
    title: "Change over change",
    steps: [
      {
        do: "build",
        say: "Slope is the change in $y$ over the change in $x$.",
        ask: "Build it for $(1, 2)$ and $(4, 8)$: the top, then the bottom.",
        tiles: ["$8 - 2$", "over", "$4 - 1$", "$2 - 4$"],
        use: 3,
        no: "$y$ on top, $x$ below, and both of them second point minus first.",
        why: "6 up over 3 across. The slope is 2.",
      },
      {
        do: "work",
        say: "Subtract **in the same order**, top and bottom.",
        text: "$(-2, 7)$ and $(4, -2)$",
        lines: [
          {
            say: "The change in $y$, second point minus first",
            show: "$-2 - 7 = -9$",
            wrong: ["$7 - (-2) = 9$"],
            no: [
              "That works only with first minus second on the bottom too. Here, go second minus first.",
            ],
          },
          {
            say: "The change in $x$",
            show: "$4 - (-2) = 6$",
            wrong: ["$-2 - 4 = -6$", "$4 - 2 = 2$"],
            no: [
              "On top it was second minus first. Keep the same order here.",
              "It is minus $-2$, which adds 2.",
            ],
          },
          {
            say: "Top over bottom",
            show: "$\\frac{-9}{6} = -\\frac{3}{2}$",
            wrong: ["$\\frac{6}{-9} = -\\frac{2}{3}$"],
            no: ["The change in $y$ goes on top."],
          },
        ],
        why: "The line falls 3 for every 2 steps right.",
      },
      {
        do: "choose",
        say: "In a story, the slope is **$y$ for each one $x$**.",
        text: "Snow on a roof is 34 cm deep at 2 hours and 22 cm deep at 6 hours.",
        ask: "The depth changes at a constant rate. How does the depth change each hour?",
        options: [
          "It drops 3 cm each hour.",
          "It drops 12 cm each hour.",
          "It rises 3 cm each hour.",
        ],
        right: 0,
        no: [
          null,
          "It dropped 12 cm in all, but that took 4 hours.",
          "It went from 34 down to 22, so it is dropping.",
        ],
        why: "12 cm in 4 hours is 3 cm for each hour, going down: $-3$.",
      },
      {
        do: "choose",
        say: "An **average** rate uses only the two ends of the stretch.",
        text: "A train has gone 40 miles at hour 1, 130 miles at hour 2 and 220 miles at hour 4.",
        ask: "What is its average speed from hour 1 to hour 4?",
        options: ["55 miles per hour", "60 miles per hour", "67.5 miles per hour"],
        right: 1,
        no: [
          "That is 220 over 4. The stretch begins at hour 1, when 40 miles were already done.",
          null,
          "That is halfway between 90 and 45, but the train went 45 for twice as long.",
        ],
        why: "$220 - 40 = 180$ miles in $4 - 1 = 3$ hours is 60 miles each hour.",
      },
    ],
  },
];

export default parts;

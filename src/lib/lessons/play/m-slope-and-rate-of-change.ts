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
        no: "$y$ goes on top. The $y$ values are 2 and 8.",
        why: "6 up over 3 across. The slope is 2.",
      },
      {
        do: "work",
        say: "Subtract **in the same order**, top and bottom.",
        text: "$(-2, 7)$ and $(4, -2)$",
        lines: [
          {
            say: "The change in $y$",
            show: "$-2 - 7 = -9$",
            wrong: ["$7 - (-2) = 9$"],
            no: ["That is first minus second. Go second minus first, as you will on the bottom."],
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
    ],
  },
];

export default parts;

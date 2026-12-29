import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-circle-equations-read",
    title: "Read the center and the radius",
    steps: [
      {
        do: "move",
        say: "In $(x - h)^2 + (y - k)^2 = r^2$, the center is $(h, k)$.",
        ask: "Move the circle until it is $(x - 2)^2 + (y - 1)^2 = 9$.",
        scene: { kind: "circle", x: [-7, 7], y: [-7, 7], from: [0, 0, 2], to: [2, 1, 3] },
        no: "The center is $(2, 1)$. The radius is 3, because $3^2$ is 9.",
        why: "Center $(2, 1)$. The 9 is the radius squared, so the radius is 3.",
      },
      {
        do: "move",
        say: "A plus inside means a **negative** center.",
        ask: "Make it $(x + 3)^2 + (y - 2)^2 = 25$.",
        scene: { kind: "circle", x: [-10, 8], y: [-9, 9], from: [2, 0, 2], to: [-3, 2, 5] },
        no: "$x + 3$ is 0 when $x$ is $-3$. The radius is the root of 25.",
        why: "Center $(-3, 2)$, radius 5.",
      },
    ],
  },
  {
    id: "m-circle-equations-square",
    title: "Standard form first",
    steps: [
      {
        do: "fill",
        say: "To make a square, add **half the middle number, squared**.",
        text: "$x^2 + 6x +$ [] is $(x + 3)^2$",
        tiles: ["$36$", "$9$", "$3$"],
        right: 1,
        no: ["Halve the 6 first. Then square it.", null, "Half of 6 is 3. Now square it."],
        why: "Half of 6 is 3, and $3^2$ is 9.",
      },
      {
        do: "work",
        say: "Whatever you add on the left, add on the **right** too.",
        text: "$x^2 + y^2 + 6x - 4y - 12 = 0$. What is the radius?",
        at: { x: 2, y: 2 },
        lines: [
          { say: "Group them, and move the 12", show: "$(x^2 + 6x) + (y^2 - 4y) = 12$" },
          {
            say: "Add 9 and 4",
            show: "$(x^2 + 6x + 9) + (y^2 - 4y + 4) = 25$",
            wrong: ["$(x^2 + 6x + 9) + (y^2 - 4y + 4) = 12$"],
            no: ["The 9 and the 4 have to be added on the right as well."],
          },
          {
            say: "Write the squares",
            show: "$(x + 3)^2 + (y - 2)^2 = 25$",
            wrong: ["$(x - 3)^2 + (y + 2)^2 = 25$"],
            no: ["The signs stay as they were: $+6x$ and $-4y$."],
          },
        ],
        why: "The right side is $r^2$, so the radius is 5.",
      },
      {
        do: "choose",
        say: "The number on the right is the radius **squared**.",
        ask: "What is the radius of $(x - 1)^2 + (y + 4)^2 = 49$?",
        options: ["$49$", "$7$", "$24.5$"],
        right: 1,
        no: ["That is $r^2$. Take its root.", null, "Take the root. Do not halve it."],
        why: "$7^2 = 49$. The center is $(1, -4)$.",
      },
      {
        do: "choose",
        say: "A circle reaches **one radius** left and right of its center.",
        text: "A circle has its center at $(-3, 2)$ and a radius of 5.",
        ask: "Which of these can be the $x$ of a point on the circle?",
        options: ["$-9$", "$-7$", "$5$"],
        right: 1,
        no: [
          "$-3 - 5 = -8$ is as far left as the circle goes.",
          null,
          "$-3 + 5 = 2$ is as far right as the circle goes.",
        ],
        why: "From $-3 - 5 = -8$ to $-3 + 5 = 2$. Only $-7$ is in between.",
      },
    ],
  },
];

export default parts;

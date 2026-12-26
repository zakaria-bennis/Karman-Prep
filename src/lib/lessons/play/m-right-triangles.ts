import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-right-triangles-c",
    title: "Find c first",
    steps: [
      {
        do: "choose",
        say: "The **hypotenuse** is across from the right angle. It is the longest side.",
        ask: "Which side is it here?",
        figure: { kind: "triangle", angles: [90, 53, 37], sides: ["5", "4", "3"] },
        options: ["$3$", "$4$", "$5$"],
        right: 2,
        no: ["That side touches the right angle.", "That side touches the right angle.", null],
        why: "5 is across from the square corner. $3^2 + 4^2 = 5^2$.",
      },
      {
        do: "work",
        say: "Looking for a **leg**? Subtract.",
        text: "A 13 foot ladder stands 5 feet from a wall. How high does it reach?",
        at: { h: 12 },
        lines: [
          {
            say: "The ladder is the longest side",
            show: "$h^2 + 5^2 = 13^2$",
            wrong: ["$13^2 + 5^2 = h^2$"],
            no: ["Then the wall would be longer than the ladder."],
          },
          {
            say: "Take 25 away",
            show: "$h^2 = 144$",
            wrong: ["$h^2 = 194$"],
            no: ["$169 - 25$, not plus."],
          },
          {
            say: "Take the root",
            show: "$h = 12$",
            wrong: ["$h = 144$", "$h = 72$"],
            no: ["144 is $h^2$. Take its root.", "Take the root of 144. Do not halve it."],
          },
        ],
        why: "12 feet up, shorter than the ladder, as it has to be.",
      },
    ],
  },
  {
    id: "m-right-triangles-special",
    title: "Two triangles worth knowing by heart",
    steps: [
      {
        do: "fill",
        say: "In a **30-60-90**, the longest side is twice the shortest.",
        text: "The side across from $30^\\circ$ is 7, so the hypotenuse is []",
        tiles: ["$14$", "$7\\sqrt{3}$", "$7\\sqrt{2}$"],
        right: 0,
        no: [null, "That is the side across from $60^\\circ$.", "That is for a 45-45-90."],
        why: "The sides go $x$, $x\\sqrt{3}$, $2x$: across from 30, 60 and 90.",
      },
      {
        do: "work",
        say: "Start from the side you know.",
        text: "A $30^\\circ$ angle and a hypotenuse of 14. How long is the side across from $60^\\circ$?",
        figure: {
          kind: "triangle",
          angles: [30, 60, 90],
          angleLabels: ["30°", "60°", ""],
          sides: ["", "?", "14"],
        },
        lines: [
          {
            say: "The shortest side",
            show: "$14 \\div 2 = 7$",
            wrong: ["$14 \\cdot 2 = 28$"],
            no: ["The hypotenuse is the long one, so halve it."],
          },
          {
            say: "Across from $60^\\circ$",
            show: "$7\\sqrt{3}$",
            wrong: ["$14\\sqrt{3}$", "$7\\sqrt{2}$"],
            no: ["Times the short side, 7. Not the long one.", "That is for a 45-45-90."],
          },
        ],
        why: "About 12.1. More than 7 and less than 14, as it should be.",
      },
      {
        do: "fill",
        say: "In a **45-45-90**, the two legs are the same.",
        text: "Each leg is 5, so the hypotenuse is []",
        tiles: ["$10$", "$5\\sqrt{2}$", "$5\\sqrt{3}$"],
        right: 1,
        no: [
          "Walking along both legs is 10. The straight way is shorter.",
          null,
          "That is for a 30-60-90.",
        ],
        why: "$5^2 + 5^2 = 50$, and the root of 50 is $5\\sqrt{2}$.",
      },
    ],
  },
];

export default parts;

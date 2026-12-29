import type { Figure } from "../figures";
import type { Part } from "../steps";

/** 5-12-13, with the right angle at C, seen from A. */
const from = (corner?: 0 | 1): Figure => ({
  kind: "triangle",
  angles: [22.6, 67.4, 90],
  sides: ["5", "12", "13"],
  from: corner,
});

const parts: Part[] = [
  {
    id: "m-trigonometric-ratios-label",
    title: "Label from the angle",
    steps: [
      {
        do: "choose",
        say: "Stand at angle $A$. The side **across** from you is the opposite.",
        ask: "Which side is it?",
        figure: from(),
        options: ["$5$", "$12$", "$13$"],
        right: 0,
        no: [
          null,
          "12 touches angle $A$. It is next to you.",
          "13 is the hypotenuse, across from the right angle.",
        ],
        why: "$BC = 5$ is the only side that does not touch $A$.",
      },
      {
        do: "choose",
        say: "Move to angle $B$, and the names **change**.",
        ask: "Which side is opposite now?",
        figure: from(),
        options: ["$5$", "$12$", "$13$"],
        right: 1,
        no: ["5 touches angle $B$. It is next to you now.", null, "13 is always the hypotenuse."],
        why: "Opposite and adjacent swapped. The hypotenuse never does.",
      },
    ],
  },
  {
    id: "m-trigonometric-ratios-pick",
    title: "Pick the ratio",
    steps: [
      {
        do: "sort",
        say: "Sine is opposite over hypotenuse. Cosine is adjacent over hypotenuse.",
        ask: "From angle $A$, with opposite 5, adjacent 12 and hypotenuse 13:",
        bins: ["$\\sin A$", "$\\cos A$"],
        cards: [
          { text: "$\\frac{5}{13}$", bin: 0, no: "5 is opposite, and 13 is the hypotenuse." },
          { text: "$\\frac{12}{13}$", bin: 1, no: "12 is adjacent, and 13 is the hypotenuse." },
          { text: "opposite over hypotenuse", bin: 0, no: "That is sine." },
          { text: "adjacent over hypotenuse", bin: 1, no: "That is cosine." },
        ],
        why: "The third one, tangent, is opposite over adjacent: $\\frac{5}{12}$.",
      },
      {
        do: "work",
        say: "A ratio gives the sides **in parts**. Find one part first.",
        text: "Angle $C$ is the right angle, $\\cos A = \\frac{3}{5}$ and $AC = 12$. How long is $BC$?",
        lines: [
          {
            say: "$AC$ is next to $A$: 3 parts are 12",
            show: "One part is 4",
            wrong: ["One part is 36"],
            no: ["3 parts are 12, so divide."],
          },
          { say: "The hypotenuse is 5 parts", show: "$AB = 20$" },
          {
            say: "Now the third side",
            show: "$BC = \\sqrt{20^2 - 12^2} = 16$",
            wrong: ["$BC = \\sqrt{20^2 + 12^2}$"],
            no: ["20 is the hypotenuse. For a leg, subtract."],
          },
        ],
        why: "The sides are 12, 16 and 20.",
      },
      {
        do: "work",
        say: "Pick the ratio with the side you **know** and the side you **want**.",
        text: "The hypotenuse is 20 and the angle is $35^\\circ$. How long is the opposite side?",
        lines: [
          {
            say: "Which ratio?",
            show: "$\\sin 35^\\circ = \\frac{x}{20}$",
            wrong: ["$\\cos 35^\\circ = \\frac{x}{20}$", "$\\sin 35^\\circ = \\frac{20}{x}$"],
            no: [
              "Cosine uses the adjacent side. You want the opposite.",
              "The hypotenuse goes on the bottom.",
            ],
          },
          {
            say: "Solve for $x$",
            show: "$x = 20 \\cdot \\sin 35^\\circ$",
            wrong: ["$x = \\frac{\\sin 35^\\circ}{20}$"],
            no: ["Multiply both sides by 20."],
          },
        ],
        why: "About 11.5, shorter than 20. If it comes out negative, the calculator is in radians.",
      },
      {
        do: "fill",
        say: "Two angles that add to $90^\\circ$ **swap** sine and cosine.",
        text: "$P$ and $Q$ add to $90^\\circ$, and $\\sin P = \\frac{8}{17}$. So $\\cos Q =$ []",
        tiles: ["$\\frac{15}{17}$", "$\\frac{8}{17}$", "$\\frac{17}{8}$"],
        right: 1,
        no: [
          "That is $\\cos P$. What is opposite $P$ is next to $Q$.",
          null,
          "Cosine is never more than 1.",
        ],
        why: "The side across from $P$ is the side next to $Q$. The same 8, the same 17.",
      },
    ],
  },
];

export default parts;

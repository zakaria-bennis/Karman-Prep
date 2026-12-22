import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-radians-pi",
    title: "Pi radians is half a turn",
    steps: [
      {
        do: "move",
        say: "$\\pi$ radians and $180^\\circ$ are the **same angle**.",
        ask: "Open the slice to $\\frac{\\pi}{2}$.",
        scene: { kind: "slice", from: 180, to: 90, step: 15, read: "radians" },
        no: "Half of $\\pi$ is half of $180^\\circ$.",
        why: "$\\frac{\\pi}{2}$ is half of 180: a quarter turn, $90^\\circ$.",
      },
      {
        do: "move",
        say: "Take $\\pi$ as 180, and it is only arithmetic.",
        ask: "Open it to $\\frac{2\\pi}{3}$.",
        scene: { kind: "slice", from: 60, to: 120, step: 15, read: "radians" },
        no: "Two thirds of 180.",
        why: "$\\frac{2 \\cdot 180}{3} = 120^\\circ$.",
      },
    ],
  },
  {
    id: "m-radians-swap",
    title: "Swap pi for 180",
    steps: [
      {
        do: "work",
        say: "**To degrees:** put 180 where the $\\pi$ is.",
        text: "$\\frac{5\\pi}{6}$",
        lines: [
          {
            say: "Swap it",
            show: "$\\frac{5 \\cdot 180}{6}$",
            wrong: ["$\\frac{5 \\cdot 360}{6}$"],
            no: ["$\\pi$ is half a turn, 180. The full turn is $2\\pi$."],
          },
          {
            say: "Work it out",
            show: "$150^\\circ$",
            wrong: ["$900^\\circ$"],
            no: ["Now divide by the 6."],
          },
        ],
        why: "A bit less than 180, just as $\\frac{5}{6}$ is a bit less than 1.",
      },
      {
        do: "fill",
        say: "**To radians:** divide by 180 and attach the $\\pi$.",
        text: "$135^\\circ =$ []",
        tiles: ["$\\frac{3\\pi}{4}$", "$\\frac{4}{3\\pi}$", "$135\\pi$"],
        right: 0,
        no: [
          null,
          "Upside down. The $\\pi$ goes on top.",
          "That is more than 67 full turns. Divide by 180 first.",
        ],
        why: "$\\frac{135}{180}$ is $\\frac{3}{4}$, so it is three quarters of $\\pi$.",
      },
      {
        do: "work",
        say: "In radians, an arc is just **radius times angle**.",
        text: "The radius is 8 and the angle is $135^\\circ$. How long is the arc?",
        lines: [
          {
            say: "Radians first",
            show: "$135^\\circ = \\frac{3\\pi}{4}$",
            wrong: ["$8 \\cdot 135 = 1080$"],
            no: ["$s = r\\theta$ works only in radians. The whole circle is only about 50 around."],
          },
          {
            say: "Radius times angle",
            show: "$8 \\cdot \\frac{3\\pi}{4} = 6\\pi$",
            wrong: ["$8 + \\frac{3\\pi}{4}$"],
            no: ["Multiply them."],
          },
        ],
        why: "About 18.8, a bit more than a third of the way around.",
      },
    ],
  },
];

export default parts;

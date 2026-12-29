import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-trigonometric-ratios",
  spot: "A right triangle with sin, cos or tan in the question, an angle with one side given, or two angles that add to 90°.",
  rules: [
    "$\\sin = \\frac{\\text{opp}}{\\text{hyp}}$",
    "$\\cos = \\frac{\\text{adj}}{\\text{hyp}}$",
    "$\\tan = \\frac{\\text{opp}}{\\text{adj}}$",
    "$\\sin x^\\circ = \\cos(90 - x)^\\circ$",
  ],
  figure: {
    kind: "triangle",
    angles: [36.87, 53.13, 90],
    sides: ["3", "4", "5"],
    from: 0,
  },
  strategy: {
    name: "Label from the angle",
    steps: [
      "Stand at the angle the question names.",
      "Label the sides: opposite, adjacent, hypotenuse.",
      "Pick the ratio that uses the side you know and the side you want. If you need the third side, find the third side first with $a^2 + b^2 = c^2$.",
      "Two angles that add to 90°? Their sine and cosine swap.",
    ],
  },
  tries: [
    {
      text: "In right triangle $ABC$, angle $C$ is the right angle, $AC = 8$, $BC = 15$ and $AB = 17$. What is $\\cos A$?",
      choices: ["$\\frac{15}{17}$", "$\\frac{8}{17}$", "$\\frac{17}{8}$", "$\\frac{8}{15}$"],
      right: 1,
      why: "At angle $A$, the hypotenuse is $AB = 17$ and the leg that touches $A$ is $AC = 8$. Cosine is adjacent over hypotenuse: $\\frac{8}{17}$. $\\frac{15}{17}$ is the **Wrong corner** trap: it is $\\cos B$.",
      twin: {
        text: "In right triangle $ABC$, angle $C$ is the right angle, $AC = 24$, $BC = 7$ and $AB = 25$. What is $\\cos A$?",
        choices: ["$\\frac{7}{25}$", "$\\frac{25}{24}$", "$\\frac{24}{7}$", "$\\frac{24}{25}$"],
        right: 3,
        why: "At angle $A$, the hypotenuse is $AB = 25$ and the leg that touches $A$ is $AC = 24$. Cosine is adjacent over hypotenuse: $\\frac{24}{25}$. $\\frac{7}{25}$ is the **Wrong corner** trap: it is $\\cos B$.",
      },
    },
    {
      text: "In right triangle $XYZ$, angle $Z$ is the right angle and $\\sin X = \\frac{5}{13}$. What is $\\cos Y$?",
      choices: ["$\\frac{12}{13}$", "$\\frac{13}{5}$", "$\\frac{5}{13}$", "$\\frac{5}{12}$"],
      right: 2,
      why: "The sine says the side opposite $X$ is 5 and the hypotenuse is 13. That side touches $Y$, so it is adjacent to $Y$: $\\cos Y = \\frac{5}{13}$. $\\frac{12}{13}$ is $\\cos X$, the **Wrong corner** trap.",
      twin: {
        text: "In right triangle $ABC$, angle $C$ is the right angle and $\\sin A = \\frac{3}{5}$. What is $\\cos B$?",
        choices: ["$\\frac{3}{5}$", "$\\frac{4}{5}$", "$\\frac{5}{3}$", "$\\frac{3}{4}$"],
        right: 0,
        why: "The sine says the side opposite $A$ is 3 and the hypotenuse is 5. That side touches $B$, so it is adjacent to $B$: $\\cos B = \\frac{3}{5}$. $\\frac{4}{5}$ is $\\cos A$, the **Wrong corner** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong corner",
      text: "Opposite and adjacent change when you switch angles. Label the sides from the angle in the question, not from the one nearest the numbers.",
    },
    {
      name: "Flipped ratio",
      text: "Sine and cosine always have the hypotenuse on the bottom, so they are never more than 1. If yours is, it is upside down.",
    },
    {
      name: "Radian mode",
      text: "The calculator starts in radians. In that mode, $20\\sin(35)$ gives about $-8.56$, which cannot be a length. Switch to degrees first.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Switch to degrees first",
    steps: [
      "Click the wrench (settings) and choose Degrees.",
      "Check it: sin(30) should show 0.5.",
      "Type the side as the ratio times the side you know.",
    ],
    type: ["sin(30)", "20sin(35)"],
    note: "With angle $A$ of 35° and hypotenuse 20, the side opposite $A$ is about 11.47. Ratio questions with no angle given, like $\\sin A = \\frac{3}{5}$ so $\\cos B = \\frac{3}{5}$, are faster by hand.",
  },
  quiz: [
    {
      text: "In right triangle $JKL$, angle $L$ is the right angle and $\\cos J = \\frac{7}{25}$. What is $\\sin K$?",
      choices: ["$\\frac{7}{25}$", "$\\frac{7}{24}$", "$\\frac{24}{25}$", "$\\frac{25}{7}$"],
      right: 0,
      why: "The side adjacent to $J$ is 7 and the hypotenuse is 25. That same side, $JL$, is across from $K$, so $\\sin K = \\frac{7}{25}$. The tempting $\\frac{24}{25}$ is the **Wrong corner** trap: it is $\\sin J$. $\\frac{7}{24}$ is $\\tan K$, which puts the other leg, 24, where the hypotenuse belongs. $\\frac{25}{7}$ is a Flipped ratio.",
      subject: "math",
    },
    {
      text: "In right triangle $ABC$, angle $C$ is the right angle, angle $A$ measures $40^\\circ$, and $AC = 15$. To find $BC$, which equation should you write first?",
      choices: [
        "$\\sin 40^\\circ = \\frac{BC}{15}$",
        "$\\tan 40^\\circ = \\frac{BC}{15}$",
        "$\\cos 40^\\circ = \\frac{BC}{15}$",
        "$\\tan 40^\\circ = \\frac{15}{BC}$",
      ],
      right: 1,
      why: "From $A$, $BC$ is opposite and $AC = 15$ is adjacent. Opposite over adjacent is tangent: $\\tan 40^\\circ = \\frac{BC}{15}$. The tempting sine puts 15 on the bottom as if it were the hypotenuse, but the hypotenuse is $AB$. $\\frac{15}{BC}$ is a Flipped ratio, true for angle $B$ only, a Wrong corner mix-up. Cosine also treats 15 as the hypotenuse.",
      subject: "math",
    },
    {
      text: "In right triangle $ABC$, angle $C$ is the right angle, angle $A$ measures $35^\\circ$, and $AB = 20$. To find $BC$, Nia types 20sin(35) and gets about $-8.56$. What went wrong?",
      choices: [
        "She should use cosine, because $BC$ touches angle $A$.",
        "She should divide: $BC = \\frac{20}{\\sin 35^\\circ}$.",
        "She should type 20sin(55), because $BC$ is across from angle $B$.",
        "Her calculator is in radians; in degrees the same line gives about 11.47.",
      ],
      right: 3,
      why: "Her setup is right: $BC$ is opposite $A$ and $AB$ is the hypotenuse, so $BC = 20\\sin 35^\\circ$. A negative length is the sign of Radian mode; in degrees it is about 11.47. $BC$ does not touch $A$, so cosine is the **Wrong corner** trap. Dividing gives about 34.9, longer than the hypotenuse. 20sin(55) finds $AC$, not $BC$.",
      subject: "math",
    },
    {
      text: "Which question is faster to answer by hand than with the calculator?",
      choices: [
        "In right triangle $ABC$, angle $C$ is $90^\\circ$ and $\\sin A = \\frac{3}{5}$. What is $\\cos B$?",
        "In a right triangle, an angle of $52^\\circ$ has a hypotenuse of 30. How long is the side opposite it?",
        "In a right triangle, an angle of $28^\\circ$ has an adjacent side of 12. How long is the opposite side?",
        "A right triangle has legs of 7 and 11. What is its smallest angle, to the nearest degree?",
      ],
      right: 0,
      why: "Angles $A$ and $B$ add to 90°, so $\\cos B = \\sin A = \\frac{3}{5}$ with no work at all. The other three need a calculator in degree mode: $30\\sin 52^\\circ \\approx 23.6$, $12\\tan 28^\\circ \\approx 6.4$, and the smallest angle needs the inverse tangent of $\\frac{7}{11}$, about 32°.",
      subject: "math",
    },
    {
      text: "In right triangle $RST$, the right angle is at $T$. If $\\sin R = \\frac{12}{13}$ and $RT = 10$, what is the length of $ST$?",
      choices: ["$\\frac{25}{6}$", "$\\frac{120}{13}$", "$24$", "$26$"],
      right: 2,
      why: "$\\sin R = \\frac{ST}{RS} = \\frac{12}{13}$, so $ST = 12k$ and $RS = 13k$. The third side is $5k$, because $5^2 + 12^2 = 13^2$. $RT$ touches $R$, so it is adjacent: $5k = 10$, $k = 2$, and $ST = 12k = 24$. $\\frac{120}{13}$ treats $RT$ as the hypotenuse. $\\frac{25}{6}$ is the **Wrong corner** trap: it treats $RT$ as the side opposite $R$. 26 is the hypotenuse, $RS$.",
      subject: "math",
    },
  ],
};

export default lesson;

import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-circles",
  spot: "An angle written with $\\pi$, a circle with a radius of 1, or a circle with an arc, a sector or a tangent line.",
  rules: [
    "$\\pi \\text{ radians} = 180^\\circ$",
    "Unit circle: $x = \\cos \\theta$, $y = \\sin \\theta$, $\\tan \\theta = \\frac{y}{x}$",
    "$\\text{arc} = \\frac{\\theta}{360} \\cdot 2\\pi r$",
    "$\\text{sector} = \\frac{\\theta}{360} \\cdot \\pi r^2$",
    "Tangent and radius: $90^\\circ$",
  ],
  figure: { kind: "circle", angle: 120, show: "unit", radians: true },
  strategy: {
    name: "Swap pi for 180",
    steps: [
      "Radians to degrees: put 180 where the $\\pi$ is. Degrees to radians: divide by 180 and attach $\\pi$.",
      "Arc or sector: take the angle over 360, then that fraction of $2\\pi r$ for an arc or of $\\pi r^2$ for a sector.",
      "Sine or cosine of a large angle: take away full turns of $2\\pi$, then find the point on the unit circle. Cosine is $x$ and sine is $y$.",
      "Tangent line: draw the radius to the point where the line touches the circle. They meet at $90^\\circ$, so on the $xy$-plane the slope of the tangent line is the opposite reciprocal of the radius's slope.",
    ],
  },
  tries: [
    {
      text: "The measure of angle $A$ is $\\frac{5\\pi}{9}$ radians. The measure of angle $B$ is $40^\\circ$ greater than the measure of angle $A$. What is the measure of angle $B$, in degrees?",
      choices: ["$60$", "$100$", "$140$", "$240$"],
      right: 2,
      why: "$\\pi$ radians is 180°, so angle $A$ is $\\frac{5 \\cdot 180}{9} = 100$ degrees. Angle $B$ is $100 + 40 = 140$ degrees. 240 is the **Pi as 360** trap: it uses 360 for $\\pi$. 100 stops at angle $A$, and 60 takes the 40 away.",
      twin: {
        text: "The measure of angle $C$ is $\\frac{2\\pi}{5}$ radians. The measure of angle $D$ is $30^\\circ$ greater than the measure of angle $C$. What is the measure of angle $D$, in degrees?",
        choices: ["$102$", "$72$", "$42$", "$174$"],
        right: 0,
        why: "$\\pi$ radians is 180°, so angle $C$ is $\\frac{2 \\cdot 180}{5} = 72$ degrees. Angle $D$ is $72 + 30 = 102$ degrees. 174 is the **Pi as 360** trap: it uses 360 for $\\pi$. 72 stops at angle $C$, and 42 takes the 30 away.",
      },
    },
    {
      text: "In a circle with a radius of 10, an arc has a length of $5\\pi$. What is the arc's central angle?",
      choices: ["$18^\\circ$", "$90^\\circ$", "$45^\\circ$", "$36^\\circ$"],
      right: 1,
      why: "The whole circumference is $2\\pi (10) = 20\\pi$, and $\\frac{5\\pi}{20\\pi} = \\frac{1}{4}$, so the angle is $\\frac{1}{4}$ of 360°, which is 90°. 18° is the **Area or length** trap: it compares the arc with the area, $100\\pi$, instead of the circumference.",
      twin: {
        text: "In a circle with a radius of 6, an arc has a length of $2\\pi$. What is the arc's central angle?",
        choices: ["$20^\\circ$", "$120^\\circ$", "$60^\\circ$", "$30^\\circ$"],
        right: 2,
        why: "The whole circumference is $2\\pi (6) = 12\\pi$, and $\\frac{2\\pi}{12\\pi} = \\frac{1}{6}$, so the angle is $\\frac{1}{6}$ of 360°, which is 60°. 20° is the **Area or length** trap: it compares the arc with the area, $36\\pi$, instead of the circumference.",
      },
    },
    {
      text: "What is the value of $\\sin \\frac{11\\pi}{3}$?",
      choices: [
        "$-\\frac{\\sqrt{3}}{2}$",
        "$-\\frac{1}{2}$",
        "$\\frac{1}{2}$",
        "$\\frac{\\sqrt{3}}{2}$",
      ],
      right: 0,
      why: "Take away one full turn: $\\frac{11\\pi}{3} - 2\\pi = \\frac{5\\pi}{3}$, which is 300°. The point is 60° below the $x$-axis, so the sine is $-\\frac{\\sqrt{3}}{2}$. $\\frac{\\sqrt{3}}{2}$ is the **Pi as 360** trap: taking away $3\\pi$ gives 120°, on the wrong side. $\\frac{1}{2}$ is the cosine, the **Sine and cosine swapped** trap. $-\\frac{1}{2}$ belongs to an angle of 330°.",
      twin: {
        text: "What is the value of $\\sin \\frac{23\\pi}{6}$?",
        choices: [
          "$\\frac{\\sqrt{3}}{2}$",
          "$\\frac{1}{2}$",
          "$-\\frac{\\sqrt{3}}{2}$",
          "$-\\frac{1}{2}$",
        ],
        right: 3,
        why: "Take away one full turn: $\\frac{23\\pi}{6} - 2\\pi = \\frac{11\\pi}{6}$, which is 330°. The point is 30° below the $x$-axis, so the sine is $-\\frac{1}{2}$. $\\frac{1}{2}$ is the **Pi as 360** trap: taking away $3\\pi$ gives 150°, on the wrong side. $\\frac{\\sqrt{3}}{2}$ is the cosine, the **Sine and cosine swapped** trap. $-\\frac{\\sqrt{3}}{2}$ belongs to an angle of 300°.",
      },
    },
  ],
  traps: [
    {
      name: "Pi as 360",
      text: "$\\pi$ radians is half a turn, 180°. A full turn is $2\\pi$. Take away $2\\pi$ at a time: taking away one $\\pi$ lands on the opposite side of the circle and flips the sign of the sine and the cosine.",
    },
    {
      name: "Sine and cosine swapped",
      text: "Cosine is the $x$ of the point and sine is the $y$. Left of the $y$-axis the cosine is negative. Below the $x$-axis the sine is negative.",
    },
    {
      name: "Area or length",
      text: "An arc is a length, so use $2\\pi r$. A sector is an area, so use $\\pi r^2$. When the problem gives the diameter, halve the diameter first.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Stay in radian mode",
    steps: [
      "For the sine, cosine or tangent of an angle with $\\pi$, keep the calculator on Radians, the starting mode.",
      "Type the question on one line and an answer choice on the next line. Look for the same decimal.",
      "To change degrees to radians, type the degrees over 180, press the fraction button and attach $\\pi$.",
    ],
    type: ["cos(11pi/6)", "sqrt(3)/2", "225/180"],
    note: "The first two lines both show 0.8660254, so $\\cos \\frac{11\\pi}{6} = \\frac{\\sqrt{3}}{2}$. The third line shows 1.25, or $\\frac{5}{4}$, so 225° is $\\frac{5\\pi}{4}$. The mode never changes degrees to radians for you.",
  },
  quiz: [
    {
      text: "What is the measure, in radians, of an angle of $72^\\circ$?",
      choices: [
        "$\\frac{\\pi}{5}$",
        "$\\frac{2\\pi}{5}$",
        "$\\frac{5\\pi}{2}$",
        "$\\frac{4\\pi}{5}$",
      ],
      right: 1,
      why: "Divide by 180 and attach $\\pi$: $\\frac{72}{180} = \\frac{2}{5}$, so the angle is $\\frac{2\\pi}{5}$. The tempting $\\frac{\\pi}{5}$ divides by 360, the **Pi as 360** trap. $\\frac{5\\pi}{2}$ flips the fraction and is more than a full turn. $\\frac{4\\pi}{5}$ divides by 90.",
      subject: "math",
    },
    {
      text: "A circle has a radius of 7 centimeters and center $O$. Line segment $PT$ is tangent to the circle at point $T$, and $PT = 24$ centimeters. What is the length of $PO$, in centimeters?",
      choices: ["$17$", "$\\sqrt{527}$", "$25$", "$31$"],
      right: 2,
      why: "A tangent meets the radius at 90°, so triangle $OTP$ has its right angle at $T$ and $PO$ is the hypotenuse: $7^2 + 24^2 = 625$, and $\\sqrt{625} = 25$. $\\sqrt{527}$ subtracts the squares, which is for a leg. 31 adds the two lengths, and 17 subtracts them.",
      subject: "math",
    },
    {
      text: "A calculator is set to degree mode. Which line shows the value of $\\sin\\left(\\frac{\\pi}{6}\\right)$?",
      choices: ["sin(1/6)", "sin(6)", "sin(pi/6)", "sin(30)"],
      right: 3,
      why: "$\\frac{\\pi}{6}$ radians is $\\frac{180}{6} = 30$ degrees, and in degree mode sin(30) shows 0.5, the right value. The tempting sin(pi/6) works only in radian mode. In degree mode the calculator reads $\\frac{\\pi}{6}$ as about 0.52 degrees and shows 0.00914. sin(6) and sin(1/6) drop the $\\pi$ and use the wrong angles.",
      subject: "math",
    },
    {
      text: "A circle has a circumference of $24\\pi$. What is the area of a sector with a central angle of 30°?",
      choices: ["$2\\pi$", "$12\\pi$", "$48\\pi$", "$144\\pi$"],
      right: 1,
      why: "From $2\\pi r = 24\\pi$, the radius is 12, so the whole area is $144\\pi$. The fraction is $\\frac{30}{360} = \\frac{1}{12}$, and a twelfth of $144\\pi$ is $12\\pi$. $2\\pi$ is the length of the arc, the **Area or length** trap. $48\\pi$ uses 24 as the radius, and $144\\pi$ is the whole circle.",
      subject: "math",
    },
    {
      text: "In the $xy$-plane, a circle with a radius of 1 has its center at $O(0, 0)$. Points $P(1, 0)$ and $Q\\left(-\\frac{\\sqrt{3}}{2}, \\frac{1}{2}\\right)$ are on the circle. Which could be the measure, in radians, of a counterclockwise turn from $OP$ to $OQ$?",
      choices: [
        "$\\frac{17\\pi}{6}$",
        "$\\frac{13\\pi}{6}$",
        "$\\frac{19\\pi}{6}$",
        "$\\frac{8\\pi}{3}$",
      ],
      right: 0,
      why: "Take a full turn of $2\\pi$ off each choice. $\\frac{17\\pi}{6}$ becomes $\\frac{5\\pi}{6}$, or 150°, where the cosine is $-\\frac{\\sqrt{3}}{2}$ and the sine is $\\frac{1}{2}$. $\\frac{8\\pi}{3}$ becomes 120°, where the two values are the other way around: the **Sine and cosine swapped** trap. $\\frac{13\\pi}{6}$ becomes 30°, where $x$ is positive. $\\frac{19\\pi}{6}$ becomes 210°, where $y$ is negative.",
      subject: "math",
    },
  ],
};

export default lesson;

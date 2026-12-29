import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-right-triangles",
  spot: "A right-angle square in a figure, a ladder, ramp or diagonal, or angles of 45° or 30° and 60° with one side given.",
  rules: [
    "$a^2 + b^2 = c^2$",
    "45-45-90: $x,\\ x,\\ x\\sqrt{2}$",
    "30-60-90: $x,\\ x\\sqrt{3},\\ 2x$",
  ],
  figure: {
    kind: "triangle",
    angles: [36.87, 53.13, 90],
    sides: ["6", "8", "10"],
    highlight: [2],
  },
  strategy: {
    name: "Find c first",
    steps: [
      "Find the right angle. The side across from it is the hypotenuse, $c$.",
      "See 45-45-90 or 30-60-90 angles? Use the side pattern.",
      "Equilateral triangle? Its height makes two 30-60-90 triangles, and the height is $x\\sqrt{3}$.",
      "Otherwise square the sides: add for $c$, subtract for a leg.",
      "Take the square root, and match the form of the choices.",
    ],
  },
  tries: [
    {
      text: "A 17-foot ladder leans against a wall. Its foot is 8 feet from the wall. How high up the wall does the ladder reach, in feet?",
      choices: ["$15$", "$\\sqrt{353}$", "$225$", "$9$"],
      right: 0,
      why: "The ladder is across from the right angle, so it is $c$. The height is a leg: $h^2 = 17^2 - 8^2 = 289 - 64 = 225$, so $h = 15$. 225 is the **Forgetting the root** trap, and $\\sqrt{353}$ adds the squares, the **Adding for a leg** trap.",
      twin: {
        text: "A 10-foot ladder leans against a wall. Its foot is 6 feet from the wall. How high up the wall does the ladder reach, in feet?",
        choices: ["$\\sqrt{136}$", "$64$", "$8$", "$4$"],
        right: 2,
        why: "The ladder is across from the right angle, so it is $c$. The height is a leg: $h^2 = 10^2 - 6^2 = 100 - 36 = 64$, so $h = 8$. 64 is the **Forgetting the root** trap, and $\\sqrt{136}$ adds the squares, the **Adding for a leg** trap.",
      },
    },
    {
      text: "A right triangle has a $30^\\circ$ angle and a hypotenuse of 10. What is the length of the side across from the $60^\\circ$ angle?",
      choices: ["$5$", "$5\\sqrt{3}$", "$10\\sqrt{3}$", "$5\\sqrt{2}$"],
      right: 1,
      why: "The hypotenuse is $2x = 10$, so $x = 5$. The side across from 60° is the long leg, $x\\sqrt{3} = 5\\sqrt{3}$. 5 is the short leg, across from 30°: the **Swapped special sides** trap.",
      twin: {
        text: "A right triangle has a $30^\\circ$ angle and a hypotenuse of 18. What is the length of the side across from the $60^\\circ$ angle?",
        choices: ["$9$", "$18\\sqrt{3}$", "$9\\sqrt{2}$", "$9\\sqrt{3}$"],
        right: 3,
        why: "The hypotenuse is $2x = 18$, so $x = 9$. The side across from 60° is the long leg, $x\\sqrt{3} = 9\\sqrt{3}$. 9 is the short leg, across from 30°: the **Swapped special sides** trap.",
      },
    },
    {
      text: "An equilateral triangle has a height of $7\\sqrt{3}$ inches. What is the perimeter of the triangle, in inches?",
      choices: ["$21$", "$42$", "$21\\sqrt{3}$", "$14$"],
      right: 1,
      why: "The height makes two 30-60-90 triangles and is across from $60^\\circ$, so $x\\sqrt{3} = 7\\sqrt{3}$ and $x = 7$. One side is $2x = 14$, and the perimeter is $3 \\cdot 14 = 42$. 14 is only one side. 21 uses the short side, 7, as a whole side. $21\\sqrt{3}$ uses the height as a side: the **Swapped special sides** trap.",
      twin: {
        text: "An equilateral triangle has a height of $4\\sqrt{3}$ inches. What is the perimeter of the triangle, in inches?",
        choices: ["$12$", "$12\\sqrt{3}$", "$8$", "$24$"],
        right: 3,
        why: "The height makes two 30-60-90 triangles and is across from $60^\\circ$, so $x\\sqrt{3} = 4\\sqrt{3}$ and $x = 4$. One side is $2x = 8$, and the perimeter is $3 \\cdot 8 = 24$. 8 is only one side. 12 uses the short side, 4, as a whole side. $12\\sqrt{3}$ uses the height as a side: the **Swapped special sides** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Adding for a leg",
      text: "Add the squares only to find the hypotenuse. For the ladder, $13^2 + 5^2 = 194$ gives about 13.9, which is longer than the ladder itself.",
    },
    {
      name: "Forgetting the root",
      text: "$a^2 + b^2$ gives $c^2$, not $c$. In the ladder example, 144 is $h^2$; the height is 12.",
    },
    {
      name: "Swapped special sides",
      text: "In a 30-60-90 triangle, the short leg $x$ is across from 30° and the long leg $x\\sqrt{3}$ is across from 60°. The hypotenuse, $2x$, is always the longest.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Compare the decimals",
    steps: [
      "Type sqrt( around the sum of the squares, or the difference for a leg.",
      "Type each radical choice on its own line.",
      "Pick the choice whose decimal matches in every digit, not just the first two.",
    ],
    type: ["sqrt(7^2 + 9^2)", "8sqrt(2)"],
    note: "Legs of 7 and 9 give 11.40175, but $8\\sqrt{2}$ shows 11.31371: close, and wrong. With 45-45-90 or 30-60-90 angles, the side patterns are faster by hand.",
  },
  quiz: [
    {
      text: "A right triangle has a $60^\\circ$ angle and a hypotenuse of 10. What is the length of the side across from the $60^\\circ$ angle?",
      choices: ["$5$", "$5\\sqrt{2}$", "$5\\sqrt{3}$", "$10\\sqrt{3}$"],
      right: 2,
      why: "Use the 30-60-90 pattern $x$, $x\\sqrt{3}$, $2x$. The hypotenuse is $2x = 10$, so $x = 5$, and the long leg across from 60° is $5\\sqrt{3}$. The tempting 5 is the **Swapped special sides** trap: it is the short leg, across from 30°. $5\\sqrt{2}$ uses the 45-45-90 pattern. $10\\sqrt{3}$ treats the hypotenuse as $x$.",
      subject: "math",
    },
    {
      text: "A right triangle has a hypotenuse of 17 and one leg of 8. What should you do first to find the other leg?",
      choices: [
        "Subtract the sides: $17 - 8$.",
        "Add the squares: $8^2 + 17^2$.",
        "Use the 45-45-90 pattern: $8\\sqrt{2}$.",
        "Subtract the squares: $17^2 - 8^2$.",
      ],
      right: 3,
      why: "The missing side is a leg, so subtract the squares: $289 - 64 = 225$, and the leg is 15. Adding the squares is the **Adding for a leg** trap; that only finds a hypotenuse. Subtracting the sides skips the squaring. Nothing says the angles are 45°, so the 45-45-90 pattern does not apply.",
      subject: "math",
    },
    {
      text: "A right triangle has a hypotenuse of 25 and a leg of 7. Sam writes $7^2 + 25^2 = 674$ and says the other leg is $\\sqrt{674}$. What is his mistake?",
      choices: [
        "For a leg he should subtract: $25^2 - 7^2 = 576$, so the leg is 24.",
        "He forgot the square root, so the leg is 674.",
        "He should add the sides, so the leg is 32.",
        "He should use the 45-45-90 pattern, so the leg is $7\\sqrt{2}$.",
      ],
      right: 0,
      why: "Sam fell for Adding for a leg. The hypotenuse is the longest side, so a leg is found by subtracting: $625 - 49 = 576$, and $\\sqrt{576} = 24$. His $\\sqrt{674}$, about 26, is longer than the hypotenuse, which is impossible. He did take a root, so 674 is no fix. Adding sides skips the squares, and nothing says the angles are 45°.",
      subject: "math",
    },
    {
      text: "Which question is faster to answer with a side pattern than with $a^2 + b^2 = c^2$?",
      choices: [
        "A right triangle has legs of 6 and 7. Find the hypotenuse.",
        "A right triangle has a hypotenuse of 9 and a leg of 4. Find the other leg.",
        "A right triangle has two $45^\\circ$ angles and a leg of 6. Find the hypotenuse.",
        "A triangle has sides of 6, 7 and 9. Is it a right triangle?",
      ],
      right: 2,
      why: "Two 45° angles make a 45-45-90 triangle, so the hypotenuse is $6\\sqrt{2}$ at once. Legs of 6 and 7 fit no pattern, so square them: $\\sqrt{85}$. The hypotenuse of 9 and leg of 4 also need squaring, with subtraction: $\\sqrt{65}$. The last asks whether $36 + 49 = 81$, which is false, so it is not right.",
      subject: "math",
    },
    {
      text: "A rectangle has a diagonal of 26 and a width of 10. What is the area of the rectangle?",
      choices: ["$160$", "$240$", "$260$", "$5760$"],
      right: 1,
      why: "The diagonal splits the rectangle into right triangles with the diagonal as $c$. The length is a leg: $26^2 - 10^2 = 676 - 100 = 576$, so the length is 24 and the area is $10 \\cdot 24 = 240$. 5760 is the **Forgetting the root** trap. 260 uses the diagonal as the length. 160 subtracts the sides, $26 - 10 = 16$, without squaring.",
      subject: "math",
    },
  ],
};

export default lesson;

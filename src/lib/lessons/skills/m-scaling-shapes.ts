import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-scaling-shapes",
  spot: "Two similar shapes or solids, or one shape whose sides grow or shrink, and a question about an area, a surface area or a volume.",
  rules: ["Lengths: $\\times k$", "Areas: $\\times k^2$", "Volumes: $\\times k^3$"],
  figure: {
    kind: "triangle",
    angles: [53.13, 36.87, 90],
    sides: ["4", "3", "5"],
    similar: 2,
    highlight: [2],
  },
  strategy: {
    name: "Go through the length",
    steps: [
      "Find $k$, the number that every length is multiplied by.",
      "Only areas given? Divide them, then take the square root to get $k$. Only volumes given? Divide them, then take the cube root.",
      "Multiply a length by $k$, an area or a surface area by $k^2$, and a volume by $k^3$.",
      "Going from the larger shape to the smaller one, divide instead.",
    ],
  },
  tries: [
    {
      text: "Rectangle $ABCD$ is similar to rectangle $EFGH$. Each side of $EFGH$ is 4 times as long as the matching side of $ABCD$. The area of $ABCD$ is 35 square centimeters. What is the area of $EFGH$, in square centimeters?",
      choices: ["$140$", "$280$", "$560$", "$2240$"],
      right: 2,
      why: "Every length is multiplied by 4, so the area is multiplied by $4^2 = 16$, and $16 \\cdot 35 = 560$. 140 is the **Length factor on area** trap: it multiplies by 4 only once. 280 doubles the 4 instead of squaring it. 2240 uses $4^3$, which is for a volume.",
      twin: {
        text: "Triangle $PQR$ is similar to triangle $STU$. Each side of $STU$ is 5 times as long as the matching side of $PQR$. The area of $PQR$ is 12 square inches. What is the area of $STU$, in square inches?",
        choices: ["$60$", "$300$", "$120$", "$1500$"],
        right: 1,
        why: "Every length is multiplied by 5, so the area is multiplied by $5^2 = 25$, and $25 \\cdot 12 = 300$. 60 is the **Length factor on area** trap: it multiplies by 5 only once. 120 doubles the 5 instead of squaring it. 1500 uses $5^3$, which is for a volume.",
      },
    },
    {
      text: "Two right rectangular prisms are similar. The surface area of the smaller prism is 72 square inches, and the surface area of the larger prism is 450 square inches. The volume of the smaller prism is 16 cubic inches. What is the volume of the larger prism, in cubic inches?",
      choices: ["$250$", "$40$", "$100$", "$625$"],
      right: 0,
      why: "Divide the surface areas: $\\frac{450}{72} = 6.25$. Take the square root to get the length factor: $k = 2.5$. Then the volume is $16 \\cdot 2.5^3 = 250$. 100 is the **Skipping the length** trap: it multiplies the volume by 6.25. 40 multiplies by 2.5 only once. 625 multiplies by 6.25 twice.",
      twin: {
        text: "Two right rectangular prisms are similar. The surface area of the smaller prism is 40 square inches, and the surface area of the larger prism is 360 square inches. The volume of the smaller prism is 16 cubic inches. What is the volume of the larger prism, in cubic inches?",
        choices: ["$48$", "$144$", "$1296$", "$432$"],
        right: 3,
        why: "Divide the surface areas: $\\frac{360}{40} = 9$. Take the square root to get the length factor: $k = 3$. Then the volume is $16 \\cdot 3^3 = 432$. 144 is the **Skipping the length** trap: it multiplies the volume by 9. 48 multiplies by 3 only once. 1296 multiplies by 9 twice.",
      },
    },
  ],
  traps: [
    {
      name: "Length factor on area",
      text: "Sides 3 times as long make an area 9 times as large, not 3 times. The shape grows in two directions, so the 3 counts twice.",
    },
    {
      name: "Skipping the length",
      text: "An area factor never goes straight onto a volume. Surface areas of 1 to 9 mean lengths of 1 to 3, and lengths of 1 to 3 mean volumes of 1 to 27.",
    },
    {
      name: "Halving for the root",
      text: "An area 16 times as large has sides 4 times as long, not 8 times. Take the square root of 16. Do not cut 16 in half.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Find k first",
    steps: [
      "On the first line, type $k$ as the square root of the larger area over the smaller area.",
      "On the second line, multiply the smaller volume by k^3. For an area, use k^2.",
      "For $k$ from two volumes, type the cube root: cbrt( and the larger volume over the smaller one.",
    ],
    type: ["k=sqrt(200/50)", "20k^3"],
    note: "With surface areas of 50 and 200 and a small volume of 20, the first line shows $k = 2$ and the second line shows 160. When $k$ is a small whole number, by hand is just as fast.",
  },
  quiz: [
    {
      text: "Every side of a triangle is made 3 times as long. The area of the new triangle is how many times the area of the old triangle?",
      choices: ["$3$", "$6$", "$9$", "$27$"],
      right: 2,
      why: "An area is multiplied by the length factor squared: $3^2 = 9$. The tempting 3 is the **Length factor on area** trap: only lengths, such as the sides and the perimeter, become 3 times as large. 6 doubles the 3 instead of squaring it. 27 is $3^3$, the factor for a volume.",
      subject: "math",
    },
    {
      text: "The area of circle $P$ is 64 times the area of circle $Q$. The radius of circle $Q$ is 5 inches. What is the radius of circle $P$, in inches?",
      choices: ["$20$", "$40$", "$160$", "$320$"],
      right: 1,
      why: "Go back to the length: the areas are 64 times apart, so the radii are $\\sqrt{64} = 8$ times apart, and $8 \\cdot 5 = 40$. 160 is the **Halving for the root** trap: it multiplies by 32, half of 64. 320 multiplies the radius by 64, the factor for the area. 20 multiplies by 4, the cube root of 64.",
      subject: "math",
    },
    {
      text: "Two similar cylinders have volumes of 40 cubic inches and 135 cubic inches. The height of the smaller cylinder is known. To find the height of the larger cylinder, what should you do first?",
      choices: [
        "Divide 135 by 40, then take the square root.",
        "Divide 135 by 40, then multiply the height by the result.",
        "Subtract 40 from 135, then add the result to the height.",
        "Divide 135 by 40, then take the cube root.",
      ],
      right: 3,
      why: "Volumes grow by $k^3$, so the cube root brings you back to the length factor: $\\frac{135}{40} = \\frac{27}{8}$, and its cube root is $\\frac{3}{2}$. The larger cylinder is 1.5 times as tall. The square root is for areas. Multiplying the height by $\\frac{27}{8}$ uses the volume factor on a length. Similar solids grow by multiplying, so subtracting does not help.",
      subject: "math",
    },
    {
      text: "The radius of a sphere is doubled. Dana says that the volume of the sphere is doubled too. Which statement is true?",
      choices: [
        "The volume becomes 8 times as large, because $2^3 = 8$.",
        "The volume becomes 4 times as large, because $2^2 = 4$.",
        "Dana is right; the volume becomes 2 times as large.",
        "The volume becomes 6 times as large, because $2 \\cdot 3 = 6$.",
      ],
      right: 0,
      why: "A volume is multiplied by the length factor three times: $2 \\cdot 2 \\cdot 2 = 8$. Dana used the length factor only once. 4 times as large is true for the surface area of the sphere, which grows by $2^2$. 6 multiplies 2 by 3 instead of using 2 three times.",
      subject: "math",
    },
    {
      text: "Segments $AE$ and $BD$ intersect at point $C$, and segment $AB$ is parallel to segment $DE$. $AC = 6$ and $CE = 9$. The area of triangle $ABC$ is 24 square units. What is the area of triangle $EDC$, in square units?",
      choices: ["$27$", "$36$", "$81$", "$54$"],
      right: 3,
      why: "The parallel sides make the two triangles similar, and $AC$ matches $EC$, so $k = \\frac{9}{6} = 1.5$. The area is multiplied by $1.5^2 = 2.25$, and $2.25 \\cdot 24 = 54$. The tempting 36 is the **Length factor on area** trap: it multiplies by 1.5 once. 81 uses $1.5^3$, the factor for a volume. 27 adds the 3 from $9 - 6$.",
      subject: "math",
    },
  ],
};

export default lesson;

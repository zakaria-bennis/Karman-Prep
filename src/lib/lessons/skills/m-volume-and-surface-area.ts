import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-volume-and-surface-area",
  spot: "A box, can, cone or ball, and the words volume, holds, capacity, or surface area. The volume formulas are on the reference sheet. The surface area formulas are not.",
  rules: [
    "Prism: $V = Bh$, where $B$ is the area of the base",
    "Cylinder: $V = \\pi r^2 h$",
    "Cone: $V = \\frac{1}{3}\\pi r^2 h$",
    "Sphere: $V = \\frac{4}{3}\\pi r^3$",
    "Cylinder surface: $2\\pi r^2 + 2\\pi rh$",
  ],
  figure: { kind: "solid", shape: "cylinder", labels: { r: "3", h: "10" } },
  strategy: {
    name: "Formula, then solve",
    steps: [
      "Name the solid. For a volume, write its formula. For a surface area, list every face.",
      "Put in the numbers you know. Halve a diameter first.",
      "Solve for what is asked, keeping $\\pi$ until the end.",
      "Check the units: cubic for volume, square for surface area.",
    ],
  },
  tries: [
    {
      text: "A can shaped like a cylinder has a radius of 4 inches and a height of 5 inches. What is its volume, in cubic inches?",
      choices: ["$20\\pi$", "$80\\pi$", "$40\\pi$", "$72\\pi$"],
      right: 1,
      why: "The volume of a cylinder is $\\pi r^2 h = \\pi (4)^2 (5) = 16\\pi \\cdot 5 = 80\\pi$. $72\\pi$ is the surface area, the **Inside or outside** trap, and $20\\pi$ forgets to square the radius.",
      twin: {
        text: "A can shaped like a cylinder has a radius of 5 inches and a height of 6 inches. What is its volume, in cubic inches?",
        choices: ["$30\\pi$", "$60\\pi$", "$110\\pi$", "$150\\pi$"],
        right: 3,
        why: "The volume of a cylinder is $\\pi r^2 h = \\pi (5)^2 (6) = 25\\pi \\cdot 6 = 150\\pi$. $110\\pi$ is the surface area, the **Inside or outside** trap, and $30\\pi$ forgets to square the radius.",
      },
    },
    {
      text: "A cone has a volume of $12\\pi$ cubic centimeters and a height of 4 centimeters. What is the radius of its base, in centimeters?",
      choices: ["$\\sqrt{3}$", "$9$", "$3$", "$6$"],
      right: 2,
      why: "Write $12\\pi = \\frac{1}{3}\\pi r^2 (4)$. Divide by $\\pi$ and multiply by 3: $36 = 4r^2$, so $r^2 = 9$ and $r = 3$. $\\sqrt{3}$ is the **Missing one third** trap, and 9 forgets the square root.",
      twin: {
        text: "A cone has a volume of $36\\pi$ cubic centimeters and a height of 3 centimeters. What is the radius of its base, in centimeters?",
        choices: ["$6$", "$2\\sqrt{3}$", "$36$", "$12$"],
        right: 0,
        why: "Write $36\\pi = \\frac{1}{3}\\pi r^2 (3)$. Divide by $\\pi$ and multiply by 3: $108 = 3r^2$, so $r^2 = 36$ and $r = 6$. $2\\sqrt{3}$ is the **Missing one third** trap, and 36 forgets the square root.",
      },
    },
    {
      text: "A closed can shaped like a cylinder has a radius of 6 centimeters and a height of 4 centimeters. What is the total surface area of the can, in square centimeters?",
      choices: ["$48\\pi$", "$84\\pi$", "$120\\pi$", "$144\\pi$"],
      right: 2,
      why: "The side unrolls into a rectangle: $2\\pi (6)$ long and 4 tall, so $48\\pi$. The top and the bottom are two circles: $2 \\cdot \\pi (6)^2 = 72\\pi$. Together they make $120\\pi$. $48\\pi$ leaves out both circles, and $84\\pi$ counts only one circle. $144\\pi$ is the volume, the **Inside or outside** trap.",
      twin: {
        text: "A closed can shaped like a cylinder has a radius of 3 centimeters and a height of 8 centimeters. What is the total surface area of the can, in square centimeters?",
        choices: ["$57\\pi$", "$66\\pi$", "$48\\pi$", "$72\\pi$"],
        right: 1,
        why: "The side unrolls into a rectangle: $2\\pi (3)$ long and 8 tall, so $48\\pi$. The top and the bottom are two circles: $2 \\cdot \\pi (3)^2 = 18\\pi$. Together they make $66\\pi$. $48\\pi$ leaves out both circles, and $57\\pi$ counts only one circle. $72\\pi$ is the volume, the **Inside or outside** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Missing one third",
      text: "A cone or a pyramid is one third of the matching cylinder or prism. Forgetting the $\\frac{1}{3}$ makes the answer three times too big.",
    },
    {
      name: "Diameter for radius",
      text: "A can 6 inches across has a radius of 3. Using 6 makes the volume four times too big, because the radius is squared.",
    },
    {
      name: "Inside or outside",
      text: "Volume fills the inside: how much it holds. Surface area covers the outside: paint, wrapping, a label. Read which one the question wants.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Solve with one line",
    steps: [
      "Write the formula with x for the missing length, and tidy the numbers: a cone of height 9 gives $\\frac{1}{3}\\pi x^2 (9) = 3\\pi x^2$.",
      "Type it as one equation in x, with the known volume on the right.",
      "Read the vertical line on the positive side: that x is the length.",
    ],
    type: ["3pi x^2=150"],
    note: "For a cone of volume 150 and height 9, lines appear at about $x = \\pm 3.99$, so the radius is about 4. Use x, not r, because the calculator reads r as a polar letter. With clean numbers, like $96\\pi$, by hand is faster.",
  },
  quiz: [
    {
      text: "A box shaped like a right rectangular prism is 6 inches long, 4 inches wide and 2 inches tall. What is the surface area of the box, in square inches?",
      choices: ["$44$", "$88$", "$48$", "$96$"],
      right: 1,
      why: "The faces come in pairs. Three different faces have areas of $6 \\cdot 4 = 24$, $6 \\cdot 2 = 12$ and $4 \\cdot 2 = 8$. They add to 44, and each face has a twin across the box: $2 \\cdot 44 = 88$. The tempting 44 counts only one face of each pair. 48 is the volume, the **Inside or outside** trap. 96 uses four faces of 24 and leaves out the other sizes.",
      subject: "math",
    },
    {
      text: "A water tank shaped like a cylinder is 12 feet across and 5 feet tall. To find how much water it holds, what should you do first?",
      choices: [
        "Find the area of the tank's outside surface.",
        "Multiply 12 by 5, then divide by 3.",
        "Multiply $\\pi$ by $12^2$, then by 5.",
        "Find the radius: half of 12 is 6.",
      ],
      right: 3,
      why: "Across means the diameter, so halve it first: $r = 6$. Then $V = \\pi (6)^2 (5) = 180\\pi$ cubic feet. Using $12^2$ is the **Diameter for radius** trap, and it makes the answer four times too big. The outside surface is the **Inside or outside** trap. Dividing by 3 belongs to cones and pyramids, not cylinders.",
      subject: "math",
    },
    {
      text: "A pyramid has a square base 6 inches on each side and a height of 10 inches. Theo finds its volume: $6 \\times 6 \\times 10 = 360$ cubic inches. Which statement is true?",
      choices: [
        "Theo forgot the one third; the volume is 120 cubic inches.",
        "Theo should have halved the base side first; the volume is 90 cubic inches.",
        "Theo should have squared the height; the volume is 3,600 cubic inches.",
        "Theo is right; the volume is 360 cubic inches.",
      ],
      right: 0,
      why: "A pyramid holds one third of the prism with the same base and height. Theo found the prism, so this is the **Missing one third** trap: $\\frac{1}{3}(36)(10) = 120$. Halving the side treats it like a diameter, but a square has no radius. Squaring the height has no place in any volume formula here.",
      subject: "math",
    },
    {
      text: "Which question asks for a surface area rather than a volume?",
      choices: [
        "How much water fills a fish tank?",
        "How much sand fits in a cone-shaped pile?",
        "How much wrapping paper covers a gift box with no overlap?",
        "How much air is inside a beach ball?",
      ],
      right: 2,
      why: "Wrapping paper covers the outside of the box, so it is a surface area, in square units. Water in a tank, sand in a pile and air in a ball all fill the inside, so they are volumes, in cubic units. Mixing these up is the **Inside or outside** trap.",
      subject: "math",
    },
    {
      text: "A cylinder and a cone both have a radius of 4 centimeters. The cylinder is 6 centimeters tall. The cone has the same volume as the cylinder. What is the height of the cone, in centimeters?",
      choices: ["$2$", "$4.5$", "$6$", "$18$"],
      right: 3,
      why: "Formula, then solve. The cylinder holds $\\pi (4)^2 (6) = 96\\pi$. Set the cone equal: $\\frac{1}{3}\\pi (4)^2 h = 96\\pi$, so $\\frac{16}{3}h = 96$ and $h = 18$. A cone holds one third as much, so it must be 3 times as tall. 6 is the **Missing one third** trap. 2 divides by 3 instead of multiplying. 4.5 uses the diameter, 8, as the radius.",
      subject: "math",
    },
  ],
};

export default lesson;

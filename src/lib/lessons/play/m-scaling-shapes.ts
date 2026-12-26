import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-scaling-shapes-area",
    title: "Areas grow by k squared",
    steps: [
      {
        do: "choose",
        say: "The big square has sides **3 times** as long as the small square.",
        ask: "How many small squares fill the big square?",
        figure: {
          kind: "plane",
          x: [0, 7],
          y: [0, 7],
          draw: [
            { segment: [1, 2, 2, 2], tone: "blue" },
            { segment: [2, 2, 2, 3], tone: "blue" },
            { segment: [2, 3, 1, 3], tone: "blue" },
            { segment: [1, 3, 1, 2], tone: "blue" },
            { segment: [3, 2, 6, 2], tone: "warm" },
            { segment: [6, 2, 6, 5], tone: "warm" },
            { segment: [6, 5, 3, 5], tone: "warm" },
            { segment: [3, 5, 3, 2], tone: "warm" },
          ],
        },
        options: ["$3$", "$6$", "$9$"],
        right: 2,
        no: [
          "That fills only one row. The big square has 3 rows.",
          "That fills two rows. The big square has 3 rows.",
          null,
        ],
        why: "3 rows of 3 squares: $3^2 = 9$. Sides 3 times as long, area 9 times as large.",
      },
      {
        do: "sort",
        say: "Lengths grow by $k$. Areas grow by $k^2$.",
        ask: "Every side of a flat shape becomes 5 times as long. What happens to each amount?",
        bins: ["5 times as large", "25 times as large"],
        cards: [
          { text: "the height", bin: 0, no: "A height is a length, so the 5 counts once." },
          { text: "the area", bin: 1, no: "An area grows in two directions: $5 \\cdot 5$." },
          {
            text: "the perimeter",
            bin: 0,
            no: "A perimeter is sides added together, so the perimeter is a length.",
          },
          {
            text: "the paint to cover the shape",
            bin: 1,
            no: "Paint covers the area, and an area grows in two directions.",
          },
        ],
        why: "Lengths use the 5 once. Areas use the 5 twice.",
      },
      {
        do: "work",
        say: "Square the length factor first. Then multiply the area.",
        text: "The sides of triangle $T$ are 6 times as long as the sides of a similar triangle $S$. The area of $S$ is 7. What is the area of $T$?",
        lines: [
          {
            say: "The factor for the area",
            show: "$6^2 = 36$",
            wrong: ["$6 \\cdot 2 = 12$"],
            no: ["Squaring is 6 times 6, not 6 times 2."],
          },
          {
            say: "The area of $T$",
            show: "$36 \\cdot 7 = 252$",
            wrong: ["$6 \\cdot 7 = 42$"],
            no: ["6 is the factor for a side. The area needs 36."],
          },
        ],
        why: "The area of $T$ is 252, which is 36 times 7.",
      },
    ],
  },
  {
    id: "m-scaling-shapes-volume",
    title: "Volumes grow by k cubed",
    steps: [
      {
        do: "choose",
        say: "Every edge of a cube becomes **2 times** as long.",
        ask: "How many of the old cubes fill the new cube?",
        figure: { kind: "solid", shape: "cube", labels: { s: "2" } },
        options: ["$2$", "$4$", "$8$"],
        right: 2,
        no: [
          "That is one row of cubes. The new cube is also 2 deep and 2 tall.",
          "That is the bottom layer. The new cube has 2 layers.",
          null,
        ],
        why: "2 long, 2 deep and 2 tall: $2^3 = 8$.",
      },
      {
        do: "fill",
        say: "A **surface area** is an area, so $k^2$. A **volume** uses $k^3$.",
        ask: "Every length of a can becomes 4 times as large.",
        text: "The volume becomes [] times as large",
        tiles: ["$4$", "$16$", "$64$"],
        right: 2,
        no: [
          "That is how the height and the radius grow.",
          "That is how the surface area of the can grows.",
          null,
        ],
        why: "The can is 4 times as wide, as deep and as tall: $4^3 = 64$.",
      },
    ],
  },
  {
    id: "m-scaling-shapes-back",
    title: "Back to the length first",
    steps: [
      {
        do: "move",
        say: "From an area back to a side, take the **square root**.",
        ask: "Drag the corner until the square has 4 times the area of the blue square.",
        scene: {
          kind: "point",
          x: [0, 9],
          y: [0, 9],
          from: [4, 4],
          to: [[6, 6]],
          draw: [
            { segment: [3, 0, 3, 3], tone: "blue" },
            { segment: [3, 3, 0, 3], tone: "blue" },
          ],
        },
        no: "The blue sides are 3. For 4 times the area, the sides are $\\sqrt{4} = 2$ times as long.",
        why: "The blue area is 9, and $6 \\cdot 6 = 36$. The area is 4 times as large, with sides only 2 times as long.",
      },
      {
        do: "choose",
        say: "From a volume back to a length, take the **cube root**.",
        ask: "One sphere holds 64 times as much as another. How many times as long is its radius?",
        options: ["$4$", "$8$", "$32$"],
        right: 0,
        no: [
          null,
          "8 is the square root, which is for areas. $8^3$ is 512.",
          "That is half of 64. Take the cube root.",
        ],
        why: "$4 \\cdot 4 \\cdot 4 = 64$, so the radius is 4 times as long.",
      },
      {
        do: "build",
        say: "From two surface areas to a volume, always go **through the length**.",
        ask: "Put the moves in order.",
        text: "You know both surface areas and the smaller volume. You want the larger volume.",
        tiles: [
          "Divide the surface areas",
          "Take the square root",
          "Cube the result",
          "Multiply by the smaller volume",
          "Take the cube root",
        ],
        use: 4,
        no: "First find $k$: divide the areas, then take the root for areas. Then go to the volume.",
        why: "The square root gives the length factor, and the cube turns that factor into the one for volume.",
      },
      {
        do: "work",
        say: "Now do the same moves with numbers.",
        text: "Two similar boxes have surface areas of 52 and 468. The smaller box holds 24. How much does the larger box hold?",
        lines: [
          {
            say: "Divide the surface areas",
            show: "$\\frac{468}{52} = 9$",
            wrong: ["$468 - 52 = 416$"],
            no: ["Similar solids grow by multiplying, so divide to compare them."],
          },
          {
            say: "The length factor",
            show: "$\\sqrt{9} = 3$",
            wrong: ["$9 \\div 2 = 4.5$"],
            no: ["Take the square root of 9. Do not halve 9."],
          },
          {
            say: "The factor for the volume",
            show: "$3^3 = 27$",
            wrong: ["$3^2 = 9$"],
            no: ["9 is the factor for the surface area. A volume uses the 3 three times."],
          },
          {
            say: "The larger volume",
            show: "$27 \\cdot 24 = 648$",
            wrong: ["$9 \\cdot 24 = 216$"],
            no: ["9 is the factor for the surface area. Use 27."],
          },
        ],
        why: "Surface area 9 times as large, lengths 3 times as long, volume 27 times as large.",
      },
      {
        do: "fill",
        say: "From the larger shape to the smaller one, **divide**.",
        ask: "Sides 5 times as long, and the larger area is 200.",
        text: "The smaller area is []",
        tiles: ["$8$", "$40$", "$5000$"],
        right: 0,
        no: [
          null,
          "That divides by 5. An area needs $5^2 = 25$.",
          "That multiplies by 25. The smaller area has to be less than 200.",
        ],
        why: "$200 \\div 25 = 8$.",
      },
    ],
  },
];

export default parts;

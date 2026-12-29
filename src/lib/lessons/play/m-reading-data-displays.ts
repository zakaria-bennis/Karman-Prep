import type { Part } from "../steps";

const books = [0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4];

const parts: Part[] = [
  {
    id: "m-reading-data-displays-mark",
    title: "Know what one mark stands for",
    steps: [
      {
        do: "choose",
        say: "Here each dot is **one student**.",
        ask: "How many students read 3 books?",
        figure: { kind: "data", chart: "dot", values: books },
        options: ["$3$", "$4$", "$12$"],
        right: 1,
        no: [
          "3 is the number of books. Count the dots above it.",
          null,
          "That is how many books they read together: 4 times 3.",
        ],
        why: "Four dots stand over the 3, so four students read 3 books.",
      },
      {
        do: "choose",
        say: "In a box plot, the line inside the box is the **median**.",
        ask: "What is it here?",
        figure: { kind: "data", chart: "box", five: [4, 10, 16, 20, 30] },
        options: ["$10$", "$16$", "$17$"],
        right: 1,
        no: [
          "That is the left end of the box, where the lowest quarter ends.",
          null,
          "That is halfway from 4 to 30. The median is the line in the box.",
        ],
        why: "Half the data is below 16, half above. The mean is not shown at all.",
      },
      {
        do: "choose",
        say: "The **range** is the greatest value minus the least: the two ends of the whiskers.",
        figure: { kind: "data", chart: "box", five: [4, 10, 16, 20, 30] },
        ask: "What is the range here?",
        options: ["$26$", "$10$", "$30$"],
        right: 0,
        no: [
          null,
          "That is the width of the box, $20 - 10$. Use the ends of the whiskers.",
          "That is the greatest value. Subtract the least.",
        ],
        why: "$30 - 4 = 26$.",
      },
    ],
  },
  {
    id: "m-reading-data-displays-weight",
    title: "Count, then weight",
    steps: [
      {
        do: "work",
        say: "Each value counts **as often as it happens**.",
        text: "2 students read 0 books, 5 read 1, 6 read 2, 4 read 3 and 3 read 4. What is the mean?",
        lines: [
          {
            say: "How many students",
            show: "$2 + 5 + 6 + 4 + 3 = 20$",
            wrong: ["$0 + 1 + 2 + 3 + 4 = 10$"],
            no: ["That adds the numbers of books, not the students."],
          },
          {
            say: "How many books in all",
            show: "$0(2) + 1(5) + 2(6) + 3(4) + 4(3) = 41$",
            wrong: ["$0 + 1 + 2 + 3 + 4 = 10$"],
            no: ["Six students read 2 books each. That is 12 books, not 2."],
          },
          {
            say: "Books for each student",
            show: "$\\frac{41}{20} = 2.05$",
            wrong: ["$\\frac{41}{5} = 8.2$"],
            no: ["Divide by the 20 students, not by the 5 stacks."],
          },
        ],
        why: "About 2 books each. No one read more than 4, so 8.2 could never be right.",
      },
      {
        do: "choose",
        say: "For the median, **count up** to the middle one.",
        text: "15 families: 4 have no pets, 5 have 1, 3 have 2, 2 have 3 and 1 has 4.",
        ask: "The middle family is the 8th. How many pets does it have?",
        options: ["$1$", "$2$", "$5$"],
        right: 0,
        no: [
          null,
          "That is the middle of the labels 0 to 4. Count the families: 4, then 9.",
          "5 is how many families have 1 pet.",
        ],
        why: "The first 4 have none, and families 5 to 9 have 1. The 8th is one of those.",
      },
    ],
  },
];

export default parts;

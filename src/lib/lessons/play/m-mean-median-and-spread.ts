import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-mean-median-and-spread-pull",
    title: "The mean gets pulled. The median holds still",
    steps: [
      {
        do: "move",
        say: "Watch what one far away value does.",
        ask: "Drag the last dot from 6 out to 11.",
        scene: { kind: "dots", values: [2, 3, 4, 5, 6], dot: 4, range: [0, 12], to: 11 },
        no: "Take the dot on the right all the way to 11.",
        why: "The mean moved from 4 to 5. The median is still the middle one, 4.",
      },
      {
        do: "choose",
        say: "The median is the middle of the **sorted** list.",
        text: "9, 2, 7, 4, 5",
        options: ["$7$", "$5$", "$5.4$"],
        right: 1,
        no: [
          "That is the middle as they are written. Sort them first.",
          null,
          "That is the mean, 27 over 5.",
        ],
        why: "Sorted: 2, 4, 5, 7, 9. The middle one is 5.",
      },
      {
        do: "choose",
        say: "The **frequency** says how many times a value is in the list.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["Value", "Frequency"],
          rows: [
            ["1", "2"],
            ["2", "1"],
            ["3", "4"],
          ],
        },
        ask: "What is the median?",
        options: ["$2$", "$3$", "$4$"],
        right: 1,
        no: [
          "That is the middle of the column. Count each value as many times as its frequency says.",
          null,
          "4 is a frequency, not a value in the list.",
        ],
        why: "The list is 1, 1, 2, 3, 3, 3, 3. The middle one is 3.",
      },
      {
        do: "choose",
        say: "Standard deviation is about **how spread out** they are, not how big.",
        ask: "Which list has the larger standard deviation?",
        options: ["101, 102, 103", "10, 50, 90"],
        right: 1,
        no: ["Big numbers, but they sit right next to each other.", null],
        why: "10, 50 and 90 are far apart. 101, 102 and 103 are nearly the same.",
      },
    ],
  },
  {
    id: "m-mean-median-and-spread-sums",
    title: "Sort and use sums",
    steps: [
      {
        do: "work",
        say: "The sum is the mean **times** how many there are.",
        text: "Five scores have a mean of 84. Four of them add up to 334. What is the fifth?",
        lines: [
          {
            say: "All five together",
            show: "$84 \\cdot 5 = 420$",
            wrong: ["$84 \\cdot 4 = 336$"],
            no: ["The mean of 84 is for all five scores."],
          },
          {
            say: "Take away the four",
            show: "$420 - 334 = 86$",
            wrong: ["$334 \\div 4 = 83.5$"],
            no: ["That is the mean of the four. You want the one that is missing."],
          },
        ],
        why: "The fifth score is 86.",
      },
      {
        do: "work",
        say: "Take a value out, and the **count** changes too.",
        text: "Seven values have a mean of 21. One of them, 45, is removed.",
        lines: [
          { say: "The sum was", show: "$21 \\cdot 7 = 147$" },
          {
            say: "Without the 45",
            show: "$147 - 45 = 102$",
            wrong: ["$147 + 45 = 192$"],
            no: ["It is removed, so take it away."],
          },
          {
            say: "The new mean",
            show: "$102 \\div 6 = 17$",
            wrong: ["$102 \\div 7 \\approx 14.6$"],
            no: ["One is gone, so there are six now."],
          },
        ],
        why: "The mean fell from 21 to 17. One big value held it up.",
      },
    ],
  },
];

export default parts;

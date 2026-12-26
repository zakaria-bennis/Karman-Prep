import type { Figure } from "../figures";
import type { Part } from "../steps";

const visits: Figure = {
  kind: "data",
  chart: "table",
  head: ["Library", "2022", "2024"],
  rows: [
    ["Central", "41,000", "38,000"],
    ["Eastside", "12,000", "19,000"],
    ["Riverside", "9,000", "15,000"],
  ],
};

const birds: Figure = {
  kind: "data",
  chart: "line",
  labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
  series: [
    { name: "Feeder A", values: [12, 15, 20, 24] },
    { name: "Feeder B", values: [20, 19, 16, 14] },
  ],
  yLabel: "birds",
};

const loans: Figure = {
  kind: "data",
  chart: "line",
  labels: ["2016", "2018", "2020", "2022", "2024"],
  series: [
    { name: "Print", values: [60, 55, 50, 50, 45] },
    { name: "E-books", values: [10, 20, 30, 35, 40] },
  ],
  yLabel: "loans (thousands)",
};

const towns: Figure = {
  kind: "data",
  chart: "bar",
  labels: ["Dale", "Marsh", "Troy"],
  values: [
    [10, 15, 20],
    [5, 20, 25],
  ],
  legend: ["2010", "2020"],
  yLabel: "people (thousands)",
};

const parts: Part[] = [
  {
    id: "rw-reading-tables-needs",
    title: "What does the sentence still need?",
    steps: [
      {
        do: "tap",
        say: "The sentence stops before its figure. Read **which figure is missing** first.",
        ask: "The columns are years, and the rows are libraries. Tap the words that name the row.",
        text: "A student compares three libraries. / In 2024, / {the Riverside library} / had ______ visits.",
        no: "Which words name one library?",
        why: "Riverside is the row, and 2024 is the column. Together they lead to one cell.",
      },
      {
        do: "choose",
        say: "Now go to **that row and that column**.",
        text: "In 2024, the Riverside library had ______ visits.",
        figure: visits,
        options: ["9,000", "15,000", "19,000"],
        right: 1,
        no: [
          "That is the right row, but the column is 2022.",
          null,
          "That is the right column, but the row is Eastside.",
        ],
        why: "The Riverside row meets the 2024 column at 15,000.",
      },
    ],
  },
  {
    id: "rw-reading-tables-graph",
    title: "Graphs: the key, then the axis",
    steps: [
      {
        do: "choose",
        say: "On a graph, match each line to **its name** first.",
        text: "In week 1, ______ birds came to Feeder A.",
        figure: birds,
        options: ["12", "20", "24"],
        right: 0,
        no: [
          null,
          "That is where the line for Feeder B starts. Check the names of the lines.",
          "That is Feeder A in week 4. The sentence asks about week 1.",
        ],
        why: "The line for Feeder A stands at 12 in week 1.",
      },
      {
        do: "choose",
        say: "Read the **unit** on the axis before you use the number.",
        text: "In 2024, the library lent about ______ e-books.",
        figure: loans,
        options: ["40", "45,000", "40,000"],
        right: 2,
        no: [
          "The axis counts loans in thousands, so 40 on the axis is not 40 loans.",
          "That is the line for print books.",
          null,
        ],
        why: "The e-book line stands at 40 in 2024, and the axis counts thousands: 40,000.",
      },
    ],
  },
  {
    id: "rw-reading-tables-direction",
    title: "More or less, up or down",
    steps: [
      {
        do: "choose",
        say: "Some sentences need a **name**. Test each row against the sentence.",
        text: "Of the three libraries, only ______ had fewer visits in 2024 than in 2022.",
        figure: visits,
        options: ["Eastside", "Riverside", "Central"],
        right: 2,
        no: [
          "Eastside went from 12,000 to 19,000. That is more visits, not fewer.",
          "Riverside went from 9,000 to 15,000. That is more visits, not fewer.",
          null,
        ],
        why: "Central went from 41,000 to 38,000, the only row that fell.",
      },
      {
        do: "sort",
        say: "Often each choice is a whole statement. Check **every** name, number and direction.",
        ask: "A bakery sold 40 rye loaves in May and 65 in June. Is each statement true?",
        bins: ["True", "False"],
        cards: [
          {
            text: "Rye sales rose by 25 loaves from May to June.",
            bin: 0,
            no: "From 40 to 65 is a rise of 25.",
          },
          {
            text: "Rye sales fell from 65 loaves in May to 40 in June.",
            bin: 1,
            no: "The two numbers are real, but the months are swapped.",
          },
          {
            text: "Rye sales rose to 25 loaves in June.",
            bin: 1,
            no: "Sales rose by 25, not to 25. June's number is 65.",
          },
          {
            text: "The bakery sold more rye loaves in June than in May.",
            bin: 0,
            no: "65 is more than 40.",
          },
        ],
        why: "Wrong choices often hold real numbers in the wrong place. One wrong word makes them false.",
      },
      {
        do: "choose",
        say: "Read what the example has to be **an example of**.",
        text: "Not every town grew between 2010 and 2020. For example, ______",
        figure: towns,
        options: [
          "Marsh grew from about 15,000 people to about 20,000.",
          "Dale grew from about 5,000 people to about 10,000.",
          "Dale shrank from about 10,000 people to about 5,000.",
        ],
        right: 2,
        no: [
          "That is true, but Marsh grew. The sentence needs a town that did not grow.",
          "The key says which bar is 2010. Dale's bar for 2010 is the taller one.",
          null,
        ],
        why: "Dale did not grow, and the numbers run the right way: 2010 first, then 2020.",
      },
      {
        do: "choose",
        say: "A comparison with **two** other rows has two parts to check.",
        text: "In 2020, Marsh had ______",
        figure: towns,
        options: [
          "more people than Dale but fewer than Troy.",
          "fewer people than both Dale and Troy.",
          "more people than Troy but fewer than Dale.",
        ],
        right: 0,
        no: [
          null,
          "Dale had about 5,000 people in 2020, and Marsh had about 20,000.",
          "Both parts are turned around. Compare the three bars for 2020.",
        ],
        why: "In 2020: Dale 5,000, Marsh 20,000, Troy 25,000. Marsh is in the middle.",
      },
    ],
  },
];

export default parts;

import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-reading-tables",
  spot: "A table or graph sits beside a short text with a blank, and the question asks which choice uses the data to complete the statement or the example.",
  rules: [
    "Read the sentence first",
    "Table: row, then column",
    "Graph: key, axis, unit",
    "Check every number in the choice",
  ],
  figure: {
    kind: "data",
    chart: "table",
    head: ["Library", "Visits in 2022", "Visits in 2024"],
    rows: [
      ["Central", "41,000", "38,000"],
      ["Eastside", "12,000", "19,000"],
      ["Riverside", "9,000", "15,000"],
    ],
    highlight: [[2, 2]],
  },
  strategy: {
    name: "Read what is missing",
    steps: [
      "Read the sentence up to the blank: which group, which time, which measure, more or less?",
      "Read the headings of the table, or the key, the axes and the units of the graph.",
      "Find the figures the sentence needs before you read the choices.",
      "Check every name, number and direction in the choice against the table or graph.",
    ],
  },
  tries: [
    {
      text: "Which choice most effectively uses data from the table to complete the statement?",
      passage:
        "For a report on old footbridges, a student compares four bridges in one county. The student notes that the oldest of the four, the Elm Street bridge, is also the shortest. The longest is the Mill Road bridge, which measures ______",
      choices: ["92 meters.", "275 meters.", "118 meters.", "64 meters."],
      right: 2,
      why: "The sentence needs the length of the Mill Road bridge. The Mill Road row meets the Length column at 118. The number 275 is in the right row, but it counts the people who walk across each day. The numbers 92 and 64 are lengths of other bridges. All three are the **Wrong row or column** trap.",
      figure: {
        kind: "data",
        chart: "table",
        head: ["Bridge", "Opened", "Length (meters)", "Walkers each day"],
        rows: [
          ["Elm Street", "1902", "64", "310"],
          ["Mill Road", "1931", "118", "275"],
          ["Quarry", "1958", "92", "540"],
          ["Station", "1987", "75", "1,180"],
        ],
      },
      twin: {
        text: "Which choice most effectively uses data from the table to complete the statement?",
        passage:
          "A hiking club is writing a guide to four trails on Mount Orrin. The guide warns that the shortest trail, the Ridge Trail, is not the easiest: from its start to its end, the Ridge Trail climbs ______",
        choices: ["720 meters.", "310 meters.", "540 meters.", "180 meters."],
        right: 0,
        why: "The sentence needs the climb of the Ridge Trail. The Ridge row meets the Climb column at 720. The other three numbers are the climbs of the Lake, Meadow and Forest trails, the **Wrong row or column** trap.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["Trail", "Length (km)", "Climb (meters)", "Time (hours)"],
          rows: [
            ["Forest", "9", "310", "3"],
            ["Lake", "7", "180", "2"],
            ["Meadow", "12", "540", "5"],
            ["Ridge", "6", "720", "4"],
          ],
        },
      },
    },
    {
      text: "Which choice most effectively uses data from the graph to complete the statement?",
      passage:
        "Every two years, the city of Fenwick estimates how many people walk to work and how many bike. In 2015, far more people walked. The first count in which more people biked than walked came in ______",
      choices: [
        "2019, when about 12,000 people biked and about 11,000 walked.",
        "2021, when about 13,000 people biked and about 11,000 walked.",
        "2021, when about 13 people biked and about 11 walked.",
        "2023, when about 16,000 people biked and about 10,000 walked.",
      ],
      right: 1,
      why: "Look for the first year in which the Bike line stands above the Walk line: 2021, at 13 to 11. The axis counts thousands, so 13 means 13,000, and 13 people is the **Missed unit** trap. In 2019 the lines still had walking ahead, 12 to 11, so that choice has the names turned around, the **Turned around** trap. The numbers for 2023 are true, but 2023 was not the first such count.",
      figure: {
        kind: "data",
        chart: "line",
        labels: ["2015", "2017", "2019", "2021", "2023"],
        series: [
          { name: "Walk", values: [14, 13, 12, 11, 10] },
          { name: "Bike", values: [6, 8, 11, 13, 16] },
        ],
        yLabel: "People (thousands)",
      },
      twin: {
        text: "Which choice most effectively uses data from the graph to complete the statement?",
        passage:
          "A theater company counts how many tickets it sells online and how many it sells at the door each season. In 2018, most tickets were sold at the door. The first season in which the company sold more tickets online than at the door was ______",
        choices: [
          "2022, when it sold about 9,000 tickets online and about 4,000 at the door.",
          "2020, when it sold about 7 tickets online and about 6 at the door.",
          "2019, when it sold about 8,000 tickets online and about 5,000 at the door.",
          "2020, when it sold about 7,000 tickets online and about 6,000 at the door.",
        ],
        right: 3,
        why: "The first season in which the Online bar is taller than the Door bar is 2020, at 7 to 6. The axis counts thousands, so 7 means 7,000, and 7 tickets is the **Missed unit** trap. In 2019 the door was ahead, 8 to 5, so that choice has the names turned around, the **Turned around** trap. The numbers for 2022 are true, but 2022 was not the first such season.",
        figure: {
          kind: "data",
          chart: "bar",
          labels: ["2018", "2019", "2020", "2021", "2022"],
          values: [
            [3, 5, 7, 8, 9],
            [9, 8, 6, 5, 4],
          ],
          legend: ["Online", "Door"],
          yLabel: "Tickets (thousands)",
        },
      },
    },
    {
      text: "Which choice most effectively uses data from the table to complete the example?",
      passage:
        "Campers know that a wet sleeping bag is a heavy one. A student weighed four sleeping bags dry, soaked them in water for an hour and weighed them again. Every bag gained weight, but some gained far more than others. For example, ______",
      choices: [
        "the wool bag gained 2,600 grams, while the nylon bag gained 1,300 grams.",
        "the down bag gained 1,200 grams, while the nylon bag gained only 200 grams.",
        "the cotton bag weighed 4,900 grams dry but only 2,200 grams wet.",
        "the nylon bag gained 1,200 grams, while the down bag gained only 200 grams.",
      ],
      right: 1,
      why: "Gained means wet minus dry. Down went from 900 to 2,100, a gain of 1,200, and nylon went from 1,100 to 1,300, a gain of 200. The wool choice uses the wet weights as if they were the gains, the **Wrong row or column** trap. The cotton choice swaps dry and wet, and the last choice swaps the two bags, the **Turned around** trap.",
      figure: {
        kind: "data",
        chart: "table",
        head: ["Bag", "Dry (grams)", "Wet (grams)"],
        rows: [
          ["Cotton", "2,200", "4,900"],
          ["Down", "900", "2,100"],
          ["Nylon", "1,100", "1,300"],
          ["Wool", "1,900", "2,600"],
        ],
      },
      twin: {
        text: "Which choice most effectively uses data from the table to complete the example?",
        passage:
          "A student poured tea into cups made of four materials and measured the temperature of the tea at once and again after 30 minutes. The tea cooled in every cup, but the tea in some cups cooled far more than the tea in others. For example, ______",
        choices: [
          "the tea in the glass cup cooled by 35 degrees, while the tea in the steel cup cooled by only 12.",
          "the tea in the glass cup cooled by 55 degrees, while the tea in the steel cup cooled by 78.",
          "the tea in the paper cup warmed from 61 degrees to 89 degrees.",
          "the tea in the steel cup cooled by 35 degrees, while the tea in the glass cup cooled by only 12.",
        ],
        right: 0,
        why: "Cooled by means the start minus the end. Glass went from 90 to 55, a drop of 35, and steel went from 90 to 78, a drop of 12. The second choice uses the final temperatures as if they were the drops, the **Wrong row or column** trap. The paper choice swaps start and end, and the last choice swaps the two cups, the **Turned around** trap.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["Cup", "At the start (°C)", "After 30 minutes (°C)"],
          rows: [
            ["Clay", "88", "66"],
            ["Glass", "90", "55"],
            ["Paper", "89", "61"],
            ["Steel", "90", "78"],
          ],
        },
      },
    },
  ],
  traps: [
    {
      name: "Wrong row or column",
      text: "A real number from the wrong group, the wrong year or the wrong measure. Put a finger on the row and the column before you trust a number.",
    },
    {
      name: "Turned around",
      text: "The numbers are real, but the choice swaps two names, runs the years backward or says rose when the number fell.",
    },
    {
      name: "Missed unit",
      text: "The axis or the heading counts in thousands, or in percent, and the choice leaves that out.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Find the figure first",
    steps: [
      "Cover the choices and read the sentence up to the blank.",
      "Find the cell, bar or point the sentence needs, and write the number down with its unit.",
      "Uncover the choices and look for your number. Then check every other word in that choice.",
    ],
  },
  quiz: [
    {
      passage:
        "A table lists four lakes with the area of each in square miles, the greatest depth in feet and the number of fish species. A student must complete this sentence with data from the table: “Although Lake Orme is the smallest of the four lakes, it is home to ______”",
      text: "What should the student do first?",
      choices: [
        "Find the deepest lake in the table.",
        "Read across the row for Lake Orme to the column for fish species.",
        "Compare the areas of all four lakes.",
        "Pick the choice with the largest number.",
      ],
      right: 1,
      why: "The sentence names the row, Lake Orme, and home to points to the column, fish species. That row and that column lead to one cell. The deepest lake is not what the sentence asks for, and the sentence already says that Lake Orme has the smallest area. The largest number may belong to another lake or another column: the **Wrong row or column** trap.",
      subject: "reading",
    },
    {
      passage:
        "A table shows how many visitors came to three gardens. Hill Garden: 4,200 in spring and 6,800 in summer. Lake Garden: 5,100 in spring and 4,700 in summer. Rose Garden: 3,900 in spring and 7,300 in summer. A student writes: “All three gardens had thousands of visitors in both seasons, but only one garden had fewer visitors in summer than in spring: ______”",
      text: "Which choice most effectively uses data from the table to complete the statement?",
      choices: [
        "Hill Garden, which went from 4,200 visitors to 6,800.",
        "Rose Garden, which went from 7,300 visitors to 3,900.",
        "Lake Garden, which went from 4,700 visitors to 5,100.",
        "Lake Garden, which went from 5,100 visitors to 4,700.",
      ],
      right: 3,
      why: "Fewer in summer means that the second number is lower. Lake Garden went from 5,100 in spring to 4,700 in summer. The other Lake Garden choice has the right garden but runs the seasons backward, and the Rose Garden choice does the same: the **Turned around** trap. Hill Garden's numbers are true, but Hill Garden had more visitors in summer.",
      subject: "reading",
    },
    {
      passage:
        "A bar graph shows how many newspapers four towns printed each day in 1950. The vertical axis is labeled “Copies (thousands).” The bar for Alder reaches 30, and the bar for Birch reaches 45. A student completed a sentence this way: “In 1950, Birch printed about 45 copies a day.”",
      text: "What is wrong with the student's sentence?",
      choices: [
        "The student left out the unit: the bar shows about 45,000 copies.",
        "The student read the bar for Alder instead of the bar for Birch.",
        "The student read the wrong year.",
        "The student should have added the bars for Alder and Birch.",
      ],
      right: 0,
      why: "The axis counts thousands of copies, so a bar that reaches 45 stands for about 45,000 copies: the **Missed unit** trap. The student did read the right bar, since Birch reaches 45 and Alder reaches 30. The graph shows only 1950. The sentence is about Birch alone, so nothing has to be added.",
      subject: "reading",
    },
    {
      passage:
        "A table shows the average pay per hour in four jobs at a harbor in 2023. Boat builder: 31 dollars. Crane operator: 38 dollars. Dock worker: 24 dollars. Harbor pilot: 62 dollars. A student is comparing boat builders with the workers in the other three jobs and finds that boat builders earned ______",
      text: "Which choice most effectively uses data from the table to complete the comparison?",
      choices: [
        "less per hour than the workers in all three of the other jobs.",
        "more per hour than dock workers but less than crane operators and harbor pilots.",
        "more per hour than crane operators but less than harbor pilots.",
        "about half as much per hour as crane operators.",
      ],
      right: 1,
      why: "Put the pay in order: 24, 31, 38, 62. Boat builders, at 31, are above dock workers and below the other two. They did not earn the least, since dock workers earned 24. They did not earn more than crane operators, who earned 38: the **Turned around** trap. Half of the pay belongs to a comparison with harbor pilots, 31 against 62, not with crane operators: the **Wrong row or column** trap.",
      subject: "reading",
    },
    {
      passage:
        "A line graph shows how much water two reservoirs held, as a percent of a full reservoir. Reservoir North: 80% in January, 65% in April, 40% in July and 55% in October. Reservoir South: 60% in January, 62% in April, 58% in July and 61% in October. A student writes: “The level of one reservoir hardly changed during the year, but the level of the other swung widely. Between January and July, for example, ______”",
      text: "Which choice most effectively uses data from the graph to complete the example?",
      choices: [
        "Reservoir North fell by 40 percentage points, while Reservoir South fell by only 2.",
        "Reservoir South fell by 40 percentage points, while Reservoir North fell by only 2.",
        "Reservoir North fell to 55% of a full reservoir, while Reservoir South fell to 61%.",
        "Reservoir North rose from 40% to 80%, while Reservoir South rose from 58% to 60%.",
      ],
      right: 0,
      why: "From January to July, North went from 80% to 40%, a fall of 40 points, and South went from 60% to 58%, a fall of 2. One choice gives those falls to the wrong reservoirs, and another runs the months backward and turns the falls into rises: the **Turned around** trap. The levels 55% and 61% are from October, not July: the **Wrong row or column** trap.",
      subject: "reading",
    },
  ],
};

export default lesson;

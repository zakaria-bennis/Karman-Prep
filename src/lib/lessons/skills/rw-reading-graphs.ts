import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "rw-reading-graphs",
  spot: "A table or graph sits beside a text that makes a claim, and the question asks which choice uses the data to support the claim, or to weaken it.",
  rules: ["Claim first, then the figures", "True is not enough", "Check every part of the claim"],
  figure: {
    kind: "data",
    chart: "line",
    labels: ["2016", "2018", "2020", "2022", "2024"],
    series: [
      { name: "Print", values: [60, 55, 48, 45, 42] },
      { name: "E-books", values: [10, 18, 30, 34, 40] },
    ],
    yLabel: "Loans (thousands)",
  },
  strategy: {
    name: "Claim before figures",
    steps: [
      "Read the claim first: which group, which measure, compared with what?",
      "Say what the figures must show to support the claim, or to weaken it.",
      "Find only the rows, bars or points the claim names.",
      "Test each choice twice: is it true to the figures, and does it prove the claim?",
    ],
  },
  tries: [
    {
      text: "Which choice most effectively uses data from the table to support the ranger's claim?",
      passage:
        "A state counted yearly visitors to three of its parks. A park ranger claims that from 2021 to 2023, both smaller parks drew more visitors, even though Lakeside, the largest, drew fewer.",
      choices: [
        "Hilltop rose from 8,000 to 12,000 visitors.",
        "Lakeside had 30,000 visitors in 2021, more than Hilltop and Pinewood combined.",
        "Pinewood had 9,000 visitors in 2021 and 5,000 in 2023.",
        "Hilltop rose from 8,000 to 12,000 visitors and Pinewood from 5,000 to 9,000, while Lakeside fell from 30,000 to 26,000.",
      ],
      right: 3,
      why: "The claim has three parts: both small parks rose and Lakeside fell. Only the last choice covers all three. The Hilltop choice covers one part, the **Half the claim** trap, and the Lakeside total is true but shows no change.",
      figure: {
        kind: "data",
        chart: "table",
        head: ["Park", "Visitors in 2021", "Visitors in 2023"],
        rows: [
          ["Lakeside", "30,000", "26,000"],
          ["Hilltop", "8,000", "12,000"],
          ["Pinewood", "5,000", "9,000"],
        ],
      },
      twin: {
        text: "Which choice most effectively uses data from the table to support the manager's claim?",
        passage:
          "A store counted how many of three items it sold in two months. The manager claims that from March to May, sales of both fans and sunscreen went up, even though sales of jackets went down.",
        choices: [
          "Fans rose from 20 to 90 and sunscreen from 35 to 110, while jackets fell from 120 to 45.",
          "Fans rose from 20 sold in March to 90 sold in May.",
          "Jackets sold 120 in March, more than fans and sunscreen combined.",
          "Sunscreen sold 110 in March and 35 in May.",
        ],
        right: 0,
        why: "The claim needs all three items: fans up, sunscreen up, jackets down. Only the first choice gives all three. The fans choice is the **Half the claim** trap, and the last choice swaps the columns, so that choice is not even true.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["Item", "Sold in March", "Sold in May"],
          rows: [
            ["Jackets", "120", "45"],
            ["Fans", "20", "90"],
            ["Sunscreen", "35", "110"],
          ],
        },
      },
    },
    {
      text: "Which choice most effectively uses data from the graph to support the farmer's claim?",
      passage:
        "A farm tracked how many pounds of tomatoes and peppers it sold each month. A farmer claims that the gap between tomato sales and pepper sales grew from May to August.",
      choices: [
        "Pepper sales grew from 180 pounds in May to 210 pounds in August.",
        "Tomato sales fell from 420 pounds in May to 200 pounds in August.",
        "Tomatoes outsold peppers by 20 pounds in May but by 210 pounds in August.",
        "Tomato sales rose because the summer was unusually warm.",
      ],
      right: 2,
      why: "The claim is about the gap, so the answer must compare both lines at the start and the end: 20 pounds apart in May, 210 in August. Pepper sales alone say nothing about the gap, and the falling-tomatoes choice reads the graph backward. The warm summer is a reason, and a graph never shows why, the **Overreach** trap.",
      figure: {
        kind: "data",
        chart: "line",
        labels: ["May", "June", "July", "Aug."],
        series: [
          { name: "Tomatoes", values: [200, 260, 340, 420] },
          { name: "Peppers", values: [180, 190, 200, 210] },
        ],
        yLabel: "Sales (pounds)",
      },
      twin: {
        text: "Which choice most effectively uses data from the graph to support the owner's claim?",
        passage:
          "A shop tracked how many bikes and scooters it sold each week. The owner claims that the gap between bike sales and scooter sales shrank from week 1 to week 4.",
        choices: [
          "Bikes outsold scooters by 24 in week 1 but by only 2 in week 4.",
          "Scooter sales fell from 20 in week 1 to 6 in week 4.",
          "Bike sales fell from 30 in week 1 to 22 in week 4.",
          "Scooters sold better because they cost less than bikes.",
        ],
        right: 0,
        why: "Only the first choice compares both lines at the start and the end, showing the gap went from 24 to 2. The bike choice tells about one line only, the **Half the claim** trap, and the choice about scooter sales falling reads the graph backward. The price of scooters is a reason, and a graph never shows why, the **Overreach** trap.",
        figure: {
          kind: "data",
          chart: "line",
          labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
          series: [
            { name: "Bikes", values: [30, 28, 25, 22] },
            { name: "Scooters", values: [6, 10, 15, 20] },
          ],
          yLabel: "Sold",
        },
      },
    },
    {
      text: "Which choice most effectively uses data from the graph to support the student's conclusion?",
      passage:
        "A student gave four pots of beans different amounts of water each day. The student concluded that more water made the plants grow taller, but only up to a point.",
      choices: [
        "Plant height grew from 10 cm to 25 cm as daily water went from 50 to 150 mL.",
        "Plant height grew from 10 cm to 25 cm as daily water went from 50 to 150 mL, then fell to 15 cm at 200 mL.",
        "The plant that got the most water, 200 mL a day, grew the tallest.",
        "The plant that got 150 mL of water a day grew to 25 cm.",
      ],
      right: 1,
      why: '"Only up to a point" means the height rises and then drops. Only the second choice shows both: up to 25 cm at 150 mL, then down to 15 cm at 200 mL. The first choice shows only the rise, the **Half the claim** trap.',
      figure: {
        kind: "data",
        chart: "bar",
        labels: ["50 mL", "100 mL", "150 mL", "200 mL"],
        values: [10, 20, 25, 15],
        yLabel: "Height after 3 weeks (cm)",
      },
      twin: {
        text: "Which choice most effectively uses data from the table to support the student's conclusion?",
        passage:
          "A science class tested paper airplanes with wings of different widths. One student concluded that wider wings made the planes fly farther, but only up to a point.",
        choices: [
          "Distance grew from 5 m to 10 m as wing width went from 4 cm to 8 cm, then fell to 7 m at 10 cm.",
          "Plane D had the widest wings, 10 cm, and flew the farthest.",
          "Distance grew from 5 m to 10 m as wing width went from 4 cm to 8 cm.",
          "Plane B had 6 cm wings and flew 8 m.",
        ],
        right: 0,
        why: "The conclusion says farther, but only up to a point, so the answer must show a rise and then a drop. Only the first choice does: 5 m up to 10 m, then down to 7 m. The third choice shows only the rise, the **Half the claim** trap.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["Plane", "Wing width (cm)", "Distance flown (m)"],
          rows: [
            ["A", "4", "5"],
            ["B", "6", "8"],
            ["C", "8", "10"],
            ["D", "10", "7"],
          ],
        },
      },
    },
  ],
  traps: [
    {
      name: "True but irrelevant",
      text: "The choice reads the figures correctly but does not prove the claim. Ask: if this were the only fact, would the claim be shown?",
    },
    {
      name: "Half the claim",
      text: "The choice shows only one side of a comparison, or only the first part of a pattern. Every part of the claim must be there.",
    },
    {
      name: "Overreach",
      text: "The choice claims a cause or a future the graph cannot show. A graph shows what happened, not why.",
    },
  ],
  tip: {
    kind: "reading",
    title: "The claim is a checklist",
    steps: [
      "Underline the group, the measure and the comparison the claim names.",
      "Look only at those rows, bars or points, and read the units.",
      "Keep the choice that is true to the figures and checks every box.",
    ],
  },
  quiz: [
    {
      passage:
        "A bar graph shows how many students joined two school clubs each year. Robotics: 18 in 2021, 22 in 2022, 27 in 2023. Chess: 25 in 2021, 24 in 2022, 21 in 2023. A teacher claims that the robotics club started out smaller than the chess club but ended up larger.",
      text: "Which choice most effectively uses data from the graph to support the teacher's claim?",
      choices: [
        "The chess club had 25 members in 2023.",
        "The robotics club went from 27 members in 2021 to 18 in 2023.",
        "Robotics had 18 members to chess's 25 in 2021, but 27 to chess's 21 in 2023.",
        "Robotics grew because the school bought new kits.",
      ],
      right: 2,
      why: "The claim compares both clubs at the start and the end. Robotics trailed 18 to 25 in 2021 and led 27 to 21 in 2023, which checks both. Chess had 25 members in 2021, not in 2023. Going from 27 to 18 runs the years backward. New kits is a cause the graph cannot show: the **Overreach** trap.",
      subject: "reading",
    },
    {
      passage:
        "A table lists four rivers with their length in miles, their average width in feet and their yearly flow. A student must pick the choice that best supports this claim: the longest river in the table does not carry the most water.",
      text: "What should the student do first?",
      choices: [
        "Read every number in the table before reading the claim.",
        "Find the river with the greatest average width.",
        "Pick the choice with the largest number in it.",
        "Note what the claim compares: length and yearly flow, not width.",
      ],
      right: 3,
      why: "Claim before figures: first note what the claim compares, here length and yearly flow, so you know which columns matter. The widest river does not help, since width is not in the claim. Reading every number first wastes time and invites true but irrelevant facts. The largest number may come from any column.",
      subject: "reading",
    },
    {
      passage:
        "A table shows the share of seeds that sprouted. By day 7: Type A 40%, Type B 65%, Type C 90%. By day 14: Type A 70%, Type B 75%, Type C 92%. A researcher claims Type A sprouted slowly at first but nearly caught up with Type B by day 14. A student chose: “Type C had the highest share sprouted on both days.”",
      text: "Why is the student's choice wrong?",
      choices: [
        "It misreads the table: Type C did not have the highest share.",
        "It is true to the table but says nothing about Type A catching up with Type B.",
        "It uses the day 7 column when the claim is only about day 14.",
        "It shows only the first part of the claim, not the second.",
      ],
      right: 1,
      why: "This is the true but irrelevant trap. Type C did lead on both days, but the claim is about Type A and Type B: A trailed B by 25 points on day 7 and by only 5 points on day 14. The choice does not misread the table. The claim needs both days, not only day 14. It shows neither part of the claim, not one part.",
      subject: "reading",
    },
    {
      passage:
        "A bar graph shows how many hours per week four groups of workers spent in meetings in 2019 and in 2023. Designers: 6 and 9. Engineers: 5 and 8. Managers: 14 and 11. Writers: 4 and 7. A business reporter claims that from 2019 to 2023, every group of workers spent more and more time in meetings.",
      text: "Which choice best describes data from the graph that weaken the reporter's claim?",
      choices: [
        "Managers spent 14 hours per week in meetings in 2019 but only 11 in 2023.",
        "Managers spent more time in meetings than any other group in both years.",
        "Designers went from 6 hours per week in meetings in 2019 to 9 in 2023.",
        "Writers spent less time in meetings than any other group in both years.",
      ],
      right: 0,
      why: "The claim says every group, so one group whose time fell is enough to weaken the claim. Managers fell from 14 hours to 11. Designers rose from 6 to 9, which fits the claim instead of weakening the claim. That managers had the most hours in both years, and writers the fewest, is true but irrelevant: the claim is about change over time, not about which group is ahead.",
      subject: "reading",
    },
    {
      passage:
        "A table shows average daily scooter rentals in four cities. Portside: 800 on weekdays, 1,400 on weekends. Hill City: 500 and 700. Lakemont: 900 and 1,100. Fairview: 300 and 650. A planner claims that, of the four cities, Portside had the largest weekend gain in daily rentals.",
      text: "Which choice most effectively uses data from the table to support the planner's claim?",
      choices: [
        "Portside averaged 800 rentals a day on weekdays and 1,400 on weekends.",
        "Fairview more than doubled, from 300 rentals a day on weekdays to 650 on weekends.",
        "Portside gained 600 rentals a day on weekends, more than Fairview's 350 and the 200 gained in both Hill City and Lakemont.",
        "Portside averaged 1,400 rentals a day on weekdays and 800 on weekends.",
      ],
      right: 2,
      why: "The claim compares Portside's gain with every other city's. Portside's 600 beats Fairview's 350 and the 200 in Hill City and Lakemont, so only that choice checks every box. Portside's numbers alone are half the claim, with no comparison. Fairview doubling is true but irrelevant: it is about growth by a multiple, not the largest gain. Swapping 1,400 and 800 makes that choice false.",
      subject: "reading",
    },
  ],
};

export default lesson;

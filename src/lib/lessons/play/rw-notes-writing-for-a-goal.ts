import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-writing-for-a-goal-goal",
    title: "The goal decides, not the notes",
    steps: [
      {
        do: "tap",
        say: "Skip the notes. Go straight to **the goal**.",
        ask: "Tap the words that say what the sentence must do.",
        text: "The student wants to / {emphasize how short a time a dragon fruit flower is open.} / Which choice uses the notes / to do this?",
        no: "Which piece tells you what the sentence has to be about?",
        why: "How short a time it is open. Nothing else counts, however true it is.",
      },
      {
        do: "sort",
        say: "Every one of these is **true**. That is not enough.",
        ask: "Does it say how short a time the flower is open?",
        bins: ["Yes", "No"],
        cards: [
          {
            text: "Each flower lasts only one night.",
            bin: 0,
            no: "Only one night: that is how short it is.",
          },
          { text: "Bats carry its pollen.", bin: 1, no: "True, but it says nothing about time." },
          {
            text: "It grows on a climbing cactus.",
            bin: 1,
            no: "True, but it says nothing about time.",
          },
          {
            text: "By morning, the flower is finished.",
            bin: 0,
            no: "Finished by morning: that is how short it is.",
          },
        ],
        why: "The wrong choices are true too. They just do another job.",
      },
    ],
  },
  {
    id: "rw-notes-writing-for-a-goal-fact",
    title: "Turn the goal into a question",
    steps: [
      {
        do: "choose",
        say: "Turn the goal into a short **question**: where, when, what, how many, how big?",
        ask: "The goal: specify the year the lighthouse was moved. What is the question?",
        options: [
          "When was the lighthouse built?",
          "Why was the lighthouse moved?",
          "When was the lighthouse moved?",
        ],
        right: 2,
        no: [
          "The goal says moved, not built.",
          "The goal asks for a year, not for a reason.",
          null,
        ],
        why: "The year is a when. Moved says which when.",
      },
      {
        do: "tap",
        say: "Now find the **one note** that answers the question.",
        ask: "When was the lighthouse moved?",
        text: "The lighthouse was built in 1868. / The sea wore away the beach below the tower. / {In 1986, workers rolled the tower inland.} / The lighthouse opened to visitors in 2004.",
        no: "Three notes give a year. Which note is about the move?",
        why: "Rolled inland means moved. The other two years belong to the building and the opening.",
      },
      {
        do: "choose",
        say: "**How many** asks for the number itself.",
        ask: "The goal: state how many steps lead to the top of the lighthouse.",
        options: [
          "Many steps lead to the top of the lighthouse.",
          "Visitors climb 214 steps to the top of the lighthouse.",
          "The lighthouse stands 48 meters tall.",
        ],
        right: 1,
        no: [
          "Many is not a number, so the reader still does not know how many.",
          null,
          "That number is the height, not the count of steps.",
        ],
        why: "214 answers how many. An exact number beats a vague word.",
      },
      {
        do: "choose",
        say: "A goal can ask for **two facts**. Check the choices for one fact at a time.",
        ask: "The goal: specify where and when Amara Cole gave her first concert.",
        options: [
          "In 1962, Amara Cole gave her first concert.",
          "In 1971, Amara Cole recorded her first album in Memphis.",
          "In 1962, Amara Cole gave her first concert, at a church in Memphis.",
        ],
        right: 2,
        no: [
          "When is there. Where is missing.",
          "A place and a year are there, but they belong to the album, not to the concert.",
          null,
        ],
        why: "1962 is when, and a church in Memphis is where. Both belong to the first concert.",
      },
    ],
  },
  {
    id: "rw-notes-writing-for-a-goal-verb",
    title: "Make the fact the main point",
    steps: [
      {
        do: "choose",
        say: "What you **emphasize** has to be the main point, not a side remark.",
        ask: "Which one emphasizes that the bridge was built in a single week?",
        options: [
          "The bridge, which took a week to build, is painted red.",
          "The whole bridge was built in only one week.",
          "The bridge is painted red and crosses the river.",
        ],
        right: 1,
        no: [
          "The week is tucked away between commas. The point is that it is red.",
          null,
          "It never says how long the building took.",
        ],
        why: "Only one week is what the sentence is about.",
      },
      {
        do: "choose",
        say: "Some goals ask for an **order**. Put the dates in a row first.",
        ask: "The goal: tell the order in which the three bridges opened.",
        text: "Notes: The rail bridge opened in 1891. The footbridge opened in 1880. The road bridge opened in 1934.",
        options: [
          "The rail bridge opened first, then the footbridge and then the road bridge.",
          "The footbridge opened first, then the rail bridge and then the road bridge.",
          "The city has a footbridge, a rail bridge and a road bridge.",
        ],
        right: 1,
        no: [
          "That is the order of the notes. 1880 comes before 1891.",
          null,
          "All three bridges are named, but the sentence gives no order.",
        ],
        why: "1880, 1891, 1934: footbridge, rail bridge, road bridge.",
      },
    ],
  },
];

export default parts;

import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-presenting-a-study-parts",
    title: "What they asked, what they did, what they found",
    steps: [
      {
        do: "sort",
        say: "The **method** is what they did. The **findings** are what came out.",
        ask: "Which one is each note?",
        bins: ["Method", "Findings"],
        cards: [
          {
            text: "Her team gave 120 students a reading test.",
            bin: 0,
            no: "It says what the team did.",
          },
          {
            text: "Scores were about the same in both groups.",
            bin: 1,
            no: "It says how it came out.",
          },
          {
            text: "Half the students heard quiet music.",
            bin: 0,
            no: "It says how the test was done.",
          },
          { text: "Music made no real difference.", bin: 1, no: "It says how it came out." },
        ],
        why: "Did, or found. The goal will ask for one of them by name.",
      },
      {
        do: "choose",
        say: "The goal: **present the findings**.",
        options: [
          "In 2022, Mara Lindqvist studied how music affects focus.",
          "In 2022, Mara Lindqvist found that quiet music did not change reading scores.",
          "Lindqvist's team tested 120 students, half with music and half in silence.",
        ],
        right: 1,
        no: [
          "That is what she wanted to know. What did she find?",
          null,
          "That is what they did. What did they find?",
        ],
        why: "Found that, and then the result.",
      },
    ],
  },
  {
    id: "rw-notes-presenting-a-study-list",
    title: "Goal to checklist",
    steps: [
      {
        do: "tap",
        say: "Some goals name the **readers**, too.",
        ask: "Tap the words that say what these readers need.",
        text: "The student wants to / introduce Han's research / to an audience / {unfamiliar with Han.}",
        no: "Which piece says what the audience does not know?",
        why: "They do not know her. So the sentence has to say who she is.",
      },
      {
        do: "choose",
        say: "So check two things: **who she is** and **what she studies**.",
        options: [
          "Han found that the copies caught as many fish as steel hooks.",
          "Archaeologist Ji-woo Han studies ancient fishing tools.",
          "In 2021, Han tested copies of the hooks.",
        ],
        right: 1,
        no: [
          "Who is Han, and copies of what? These readers would be lost.",
          null,
          "Who is Han, and which hooks? These readers would be lost.",
        ],
        why: "Archaeologist says who she is. Ancient fishing tools says what she studies.",
      },
    ],
  },
];

export default parts;

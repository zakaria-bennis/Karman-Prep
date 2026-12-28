import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-presenting-a-study-list",
    title: "Introduce: what do the readers know?",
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
      {
        do: "choose",
        say: "Readers who are **familiar with** Han already know who she is.",
        ask: "The goal: present Han's new finding to an audience familiar with Han.",
        options: [
          "Ji-woo Han is an archaeologist who studies ancient fishing tools.",
          "Han has now found that shell hooks caught as many fish as steel hooks.",
          "Archaeologists such as Ji-woo Han study tools of many kinds.",
        ],
        right: 1,
        no: [
          "These readers know that already, and the new finding is missing.",
          null,
          "The new finding is missing.",
        ],
        why: "No introduction is needed, so the sentence goes straight to the finding.",
      },
    ],
  },
  {
    id: "rw-notes-presenting-a-study-explain",
    title: "Explain: why, how, or what",
    steps: [
      {
        do: "sort",
        say: "**Why** asks for a reason. **How** asks for the way something is done.",
        ask: "A town painted its roofs white. Does each note tell why or how?",
        bins: ["Why", "How"],
        cards: [
          {
            text: "White roofs send sunlight back, so the rooms below stay cool.",
            bin: 0,
            no: "Cool rooms are the reason for the paint.",
          },
          {
            text: "Crews rolled two coats of paint onto each roof.",
            bin: 1,
            no: "Rolling on two coats is the way the work was done.",
          },
          {
            text: "The town wanted to lower its power bills.",
            bin: 0,
            no: "Lower bills are what the town wanted, so they are a reason.",
          },
          {
            text: "Volunteers washed each roof before the painting began.",
            bin: 1,
            no: "Washing the roof first is a step in the work.",
          },
        ],
        why: "The same project, two different questions. The goal asks only one of them.",
      },
      {
        do: "choose",
        say: "When the goal says **why**, the sentence needs the reason.",
        ask: "The goal: explain why the town painted its roofs white.",
        options: [
          "With the help of volunteers, the town painted 300 roofs white.",
          "The town's white roofs can be seen from the highway.",
          "The town painted its roofs white because white roofs keep the rooms below cool.",
        ],
        right: 2,
        no: [
          "That sentence says who helped and how many roofs. Where is the reason?",
          "That sentence says where the roofs can be seen from. Where is the reason?",
          null,
        ],
        why: "Because the rooms stay cool: that is the reason the goal asks for.",
      },
      {
        do: "fill",
        say: "When the goal says **how**, the sentence needs the way something is done.",
        text: "The bolas spider catches moths [] swinging a sticky drop of silk on a thread.",
        tiles: ["because of", "by", "instead of"],
        right: 1,
        no: [
          "Because of gives a reason. The swinging is the way the spider catches moths.",
          null,
          "Instead of says that the spider does not swing the silk.",
        ],
        why: "By swinging tells how. Look for by, or for the steps in order.",
      },
      {
        do: "choose",
        say: "A goal can also ask **what something is**. Then the sentence needs a definition.",
        ask: "The goal: explain what a cooling center is.",
        options: [
          "A cooling center is a public room kept cool so that people can escape the heat.",
          "The city opened its first cooling center in 2018.",
          "More than 400 people used the city's cooling center in July.",
        ],
        right: 0,
        no: [
          null,
          "That is when one opened. A reader still would not know what a cooling center is.",
          "That is how many people came. A reader still would not know what a cooling center is.",
        ],
        why: "What kind of thing, a public room, and what the room is for, a place to escape the heat.",
      },
    ],
  },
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
    id: "rw-notes-presenting-a-study-both",
    title: "Two jobs in one goal",
    steps: [
      {
        do: "choose",
        say: "When a goal says **and**, check the choices for one job at a time.",
        ask: "The goal: introduce the painter Ade Obi and explain why he paints on glass.",
        options: [
          "Ade Obi is a painter from Lagos who works on large sheets of glass.",
          "Ade Obi paints on glass because light can shine through the colors.",
          "Ade Obi, a painter from Lagos, works on glass because light can shine through the colors.",
        ],
        right: 2,
        no: [
          "Obi is introduced, but the reason for the glass is missing.",
          "The reason is there, but the sentence never says who Obi is.",
          null,
        ],
        why: "A painter from Lagos introduces Obi. Because light can shine through gives the reason.",
      },
    ],
  },
];

export default parts;

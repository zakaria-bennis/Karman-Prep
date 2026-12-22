import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-studies-and-experiments-two",
    title: "Two random checks",
    steps: [
      {
        do: "sort",
        say: "**Random** can happen twice: who gets in, and who gets what.",
        ask: "Which one is it?",
        bins: ["Who gets in", "Who gets what"],
        cards: [
          {
            text: "500 adults were chosen at random from the city.",
            bin: 0,
            no: "It says how people came into the study.",
          },
          {
            text: "Half were randomly assigned to stretch.",
            bin: 1,
            no: "It says who got the treatment.",
          },
          {
            text: "A coin toss decided which plants got the new soil.",
            bin: 1,
            no: "It says who got the treatment.",
          },
          {
            text: "Names were drawn from a list of all students.",
            bin: 0,
            no: "It says how people came into the study.",
          },
        ],
        why: "Chosen at random, or assigned at random. They let you say different things.",
      },
      {
        do: "choose",
        say: "**Assigned** at random? Then a cause is fair to claim.",
        text: "Adults who use the parks more also rate their health higher. No one told them how often to go.",
        ask: "What does this show?",
        options: ["Parks cause better health", "The two are linked"],
        right: 1,
        no: ["They chose for themselves. Perhaps healthy people simply go out more.", null],
        why: "No one was assigned anything, so it is a link and not a cause.",
      },
    ],
  },
  {
    id: "m-studies-and-experiments-reach",
    title: "How far does it reach?",
    steps: [
      {
        do: "choose",
        say: "**Chosen** at random? Then it reaches everyone they were chosen from.",
        text: "500 adults of one city were chosen at random.",
        ask: "Whom does the result reach?",
        options: ["The adults of that city", "Adults in every city", "Only those 500"],
        right: 0,
        no: [
          null,
          "No one from another city could be chosen.",
          "They were chosen at random, so they speak for the whole city.",
        ],
        why: "That city's adults, no further and no less.",
      },
      {
        do: "work",
        say: "Now ask both questions, one after the other.",
        text: "120 volunteer runners. Half were randomly assigned to stretch, and those got fewer injuries.",
        lines: [
          {
            say: "Assigned at random?",
            show: "Yes, so stretching likely caused it",
            wrong: ["No, so it is only a link"],
            no: ["It says randomly assigned. That is what makes a cause fair to claim."],
          },
          {
            say: "Chosen at random?",
            show: "No, so only runners like these",
            wrong: ["Yes, so all runners"],
            no: ["They were volunteers. No one drew them at random."],
          },
        ],
        why: "Stretching likely caused fewer injuries, among runners like those in the study.",
      },
    ],
  },
];

export default parts;

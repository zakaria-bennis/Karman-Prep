import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-transitions-contrast-kinds",
    title: "Which kind of turn?",
    steps: [
      {
        do: "sort",
        say: "Some turns set two facts **side by side**. Others go on **in spite of** a problem.",
        ask: "Which kind is each one?",
        bins: ["Side by side", "In spite of"],
        cards: [
          {
            text: "The north coast is dry. The south coast is wet all year.",
            bin: 0,
            no: "Neither coast is a problem for the other. The two facts only differ.",
          },
          {
            text: "The boat leaked. The crew finished the race.",
            bin: 1,
            no: "A leak should stop a boat. The crew finished in spite of the leak.",
          },
          {
            text: "Lead is soft. Steel is hard.",
            bin: 0,
            no: "Soft lead does not get in the way of hard steel. The two facts only differ.",
          },
          {
            text: "The singer had a cold. She sang every note.",
            bin: 1,
            no: "A cold should make singing hard. She sang in spite of the cold.",
          },
        ],
        why: "Side by side takes by contrast. In spite of takes nevertheless, still or even so.",
      },
      {
        do: "fill",
        say: "**Granted** admits a point first. The text then pushes past that point.",
        text: "The coast road is the better road. [] the drive takes an hour more. But nobody gets lost.",
        tiles: ["For example,", "Granted,", "As a result,"],
        right: 1,
        no: [
          "An extra hour is not an example of a better road.",
          null,
          "Being the better road does not make the drive longer.",
        ],
        why: "The writer admits the extra hour, then goes back to the point: nobody gets lost.",
      },
      {
        do: "fill",
        say: "**Rather** puts the true statement in the place of a wrong one.",
        text: "The whale is not a fish. [] the whale is a mammal.",
        tiles: ["Similarly,", "Even so,", "Rather,"],
        right: 2,
        no: [
          "A fish and a mammal are two different kinds of animal. The second is not like the first.",
          "Not being a fish is no problem for a mammal. Nothing happens in spite of anything.",
          null,
        ],
        why: "Not a fish. A mammal. The second sentence corrects the first idea.",
      },
      {
        do: "fill",
        say: "**Actually** and **on the contrary** correct what people might think.",
        text: "You might think that every desert is hot. [] some deserts are covered in ice.",
        tiles: ["Actually,", "Therefore,", "For example,"],
        right: 0,
        no: [
          null,
          "Icy deserts do not follow from thinking that deserts are hot.",
          "An icy desert is not an example of a hot one.",
        ],
        why: "Every desert is hot is a wrong belief. The second sentence corrects the belief.",
      },
    ],
  },
];

export default parts;

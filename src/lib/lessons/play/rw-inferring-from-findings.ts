import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-inferring-from-findings-cause",
    title: "Two things together are not yet a cause",
    steps: [
      {
        do: "tap",
        say: "Students who ate breakfast scored higher. Was it the breakfast?",
        ask: "Tap the part that makes you doubt it.",
        text: "Students who ate breakfast / scored higher on math quizzes. / {They also slept an hour more each night} / than those who skipped it.",
        no: "Look for something else that was different about those students.",
        why: "Perhaps it was the sleep. With two differences, no one can tell which one did it.",
      },
      {
        do: "choose",
        say: "So the study can say only **so much**.",
        text: "They ate breakfast and slept more, and they scored higher. So the study ______",
        options: [
          "shows that breakfast raises scores.",
          "cannot tell whether it was the breakfast or the sleep.",
          "proves that sleep does not matter.",
        ],
        right: 1,
        no: [
          "It may have been the sleep. The study cannot tell.",
          null,
          "It proves nothing about sleep, except that they got more of it.",
        ],
        why: "The careful ending is the right one.",
      },
    ],
  },
  {
    id: "rw-inferring-from-findings-shrink",
    title: "Shrink to the finding",
    steps: [
      {
        do: "sort",
        say: "Stay with **who** was studied and **what** was measured.",
        ask: "A cream was tested on 40 mice for one day. They licked their paws less. Fair, or too much?",
        bins: ["Fair", "Too much"],
        cards: [
          {
            text: "It may help mice, at least for a short time.",
            bin: 0,
            no: "Mice, a short time, and only may. That is just what was tested.",
          },
          { text: "It will work in people.", bin: 1, no: "Only mice were tested." },
          { text: "It cures sore paws.", bin: 1, no: "One day of less licking is not a cure." },
          {
            text: "In this test, treated mice licked less.",
            bin: 0,
            no: "That is exactly what they saw.",
          },
        ],
        why: "From mice to people, or from a day to forever: too much.",
      },
      {
        do: "fill",
        say: "Small words keep a claim **honest**.",
        text: "The results [] that the cream eases pain in mice.",
        tiles: ["prove", "suggest", "guarantee"],
        right: 1,
        no: ["One small study does not prove it.", null, "No study can promise that."],
        why: "Suggest, may, at least here. Those are the words of a right answer.",
      },
    ],
  },
];

export default parts;

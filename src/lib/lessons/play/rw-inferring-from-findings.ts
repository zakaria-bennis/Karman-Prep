import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-inferring-from-findings-facts",
    title: "Add the facts up",
    steps: [
      {
        do: "choose",
        say: "The ending is already in the text. **Add the facts up.**",
        text: "The water could be cloudy because of a cracked pipe, a broken pump, or heavy rain. The pipes had no cracks. The pump worked. So the cause was most likely ______",
        options: ["a cracked pipe.", "heavy rain.", "an old filter."],
        right: 1,
        no: [
          "They checked. The pipes had no cracks.",
          null,
          "It sounds possible, but the text never mentions a filter.",
        ],
        why: "Three causes, and two are crossed out. One is left.",
      },
      {
        do: "sort",
        say: "**Must** be true beats **might** be true.",
        ask: "Plants with morning sun gave as many tomatoes as plants with sun all day. What follows?",
        bins: ["It follows", "It does not"],
        cards: [
          {
            text: "Tomatoes may not need sun all day.",
            bin: 0,
            no: "Half the sun gave just as many tomatoes.",
          },
          {
            text: "Tomatoes grow best in the shade.",
            bin: 1,
            no: "No plant was in the shade all day.",
          },
          { text: "Sun all day harms tomatoes.", bin: 1, no: "Those plants did just as well." },
        ],
        why: "The first one only says what the numbers already said.",
      },
    ],
  },
  {
    id: "rw-inferring-from-findings-turn",
    title: "Watch the words that turn the text",
    steps: [
      {
        do: "tap",
        say: "One small word can tell you which way the ending goes.",
        ask: "Tap the word that sets the trial against the belief.",
        text: "Many gardeners believe that tomatoes need sun all day. In a recent trial, {however,} plants with only morning sun did just as well.",
        no: "Look for the word that sets the trial against the belief.",
        why: "However. So the ending will go against what the gardeners believe.",
      },
      {
        do: "choose",
        say: "Now finish the text, in the way it was going.",
        text: "Many gardeners believe that tomatoes need sun all day. In a trial, however, plants with only morning sun did just as well. This suggests that ______",
        options: [
          "gardeners were right all along.",
          "tomatoes may need less sun than gardeners think.",
          "tomatoes never need any sun.",
        ],
        right: 1,
        no: [
          "The trial went against them.",
          null,
          "Never is too much. The plants still had the morning sun.",
        ],
        why: "Against the belief, and no further than the facts.",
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
    id: "rw-inferring-from-findings-case",
    title: "Carry a finding to a new case",
    steps: [
      {
        do: "tap",
        say: "Some texts give a **general finding** and then one **new case**.",
        ask: "Tap the general finding.",
        text: "{Studies show that people serve themselves less food when their plates are small.} / This fall, a school cafeteria will trade its large plates for small ones.",
        no: "Which sentence is about people in general, not about one school?",
        why: "The finding is about people in general. The cafeteria is the new case.",
      },
      {
        do: "choose",
        say: "Put the new case **inside** the finding.",
        text: "People serve themselves less food when their plates are small. A cafeteria will switch to small plates. If the finding holds there, the students will likely ______",
        options: [
          "eat their lunch faster.",
          "serve themselves less food than before.",
          "bring their lunch from home.",
        ],
        right: 1,
        no: [
          "The finding is about how much food, not about how fast people eat.",
          null,
          "The finding says nothing about where the food comes from.",
        ],
        why: "Small plates, less food: the same finding, now with students in it.",
      },
      {
        do: "choose",
        say: "Check which **side** of the finding the new case is on.",
        text: "Bees visit blue flowers far more often than red ones. A gardener replaces all her blue flowers with red ones. Bees will most likely ______",
        options: [
          "visit her garden less often than before.",
          "visit her garden more often than before.",
          "visit every garden less often than before.",
        ],
        right: 0,
        no: [
          null,
          "Read the finding again: blue flowers get more visits, and she took the blue flowers out.",
          "Only one garden changed its flowers.",
        ],
        why: "From blue to red is from more visits to fewer, in that one garden.",
      },
    ],
  },
];

export default parts;

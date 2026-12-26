import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-completing-an-argument-facts",
    title: "Fact plus fact",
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
    id: "rw-completing-an-argument-turn",
    title: "Watch the words that turn it",
    steps: [
      {
        do: "tap",
        say: "One small word can tell you which way the ending goes.",
        ask: "Tap the word that turns this one around.",
        text: "Many gardeners believe that tomatoes need sun all day. In a recent trial, {however,} plants with only morning sun did just as well.",
        no: "Look for the word that sets the trial against the belief.",
        why: "However. So the ending will go against what the gardeners believe.",
      },
      {
        do: "choose",
        say: "Now finish it, in the way it was going.",
        text: "This suggests that ______",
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
];

export default parts;
